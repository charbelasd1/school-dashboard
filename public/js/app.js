// Client-side enhancements. Everything here is progressive: the app works without JavaScript.
// Kept in an external file because helmet's Content-Security-Policy blocks inline scripts.
(function () {
  'use strict';

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
  var perms = (document.body.getAttribute('data-perms') || '').split(',');
  var can = function (p) { return perms.indexOf(p) !== -1; };

  // ---------- Modifier key label ----------
  $$('[data-mod]').forEach(function (el) { el.textContent = isMac ? '⌘ K' : 'Ctrl K'; });

  // ---------- Theme ----------
  $$('[data-theme-toggle]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      try { localStorage.setItem('theme', next); } catch (e) { /* ignore */ }
    });
  });

  // ---------- Mobile navigation ----------
  $$('[data-nav-toggle]').forEach(function (b) {
    b.addEventListener('click', function () { document.body.classList.toggle('nav-open'); });
  });
  $$('[data-nav-close]').forEach(function (b) {
    b.addEventListener('click', function () { document.body.classList.remove('nav-open'); });
  });

  // ---------- Toasts ----------
  function dismiss(t) {
    if (!t || t.classList.contains('out')) return;
    t.classList.add('out');
    setTimeout(function () { t.remove(); }, 260);
  }
  // Notices stay until dismissed (no auto-hide)
  $$('[data-notice-close]').forEach(function (b) {
    b.addEventListener('click', function () { dismiss(b.closest('.notice')); });
  });

  // ---------- Confirm dialog (replaces window.confirm) ----------
  var confirmDialog = $('#confirm-dialog');
  document.addEventListener('submit', function (e) {
    var form = e.target;
    var msg = form.getAttribute('data-confirm');
    if (!msg || form.dataset.confirmed) return;
    e.preventDefault();
    if (!confirmDialog || typeof confirmDialog.showModal !== 'function') {
      if (window.confirm(msg)) { form.dataset.confirmed = '1'; form.submit(); }
      return;
    }
    $('[data-confirm-text]', confirmDialog).textContent = msg;
    var okBtn = $('[data-confirm-ok]', confirmDialog);
    okBtn.textContent = form.getAttribute('data-confirm-label') || 'Delete';
    confirmDialog.returnValue = '';
    confirmDialog.showModal();
    okBtn.focus();
    confirmDialog.addEventListener('close', function onClose() {
      confirmDialog.removeEventListener('close', onClose);
      if (confirmDialog.returnValue === 'ok') { form.dataset.confirmed = '1'; form.submit(); }
    });
  });

  // ---------- Command palette ----------
  var palette = $('#palette');
  var input = palette && $('[data-palette-input]', palette);
  var list = palette && $('[data-palette-list]', palette);
  var ICONS = { Course: 'book', Student: 'cap', Teacher: 'teacher', Go: 'right', Action: 'plus', Theme: 'moon', Account: 'user' };

  var commands = [
    { type: 'Go', label: 'Dashboard', sub: 'Overview & charts', url: '/dashboard', kw: 'home overview' },
    { type: 'Go', label: 'Students', sub: 'All student records', url: '/students' },
    { type: 'Go', label: 'Courses', sub: 'Catalogue & rosters', url: '/courses' },
    { type: 'Go', label: 'Teachers', sub: 'Faculty directory', url: '/teachers' },
    { type: 'Go', label: 'Activity', sub: 'Audit trail of changes', url: '/activity', kw: 'log history audit' },
    { type: 'Account', label: 'Your account', sub: 'Profile & password', url: '/account', kw: 'profile password settings' },
    { type: 'Go', label: 'Students without courses', sub: 'Filter: unenrolled', url: '/students?status=unenrolled', kw: 'unenrolled empty' },
  ];
  if (can('manageUsers')) commands.push({ type: 'Go', label: 'Users & roles', sub: 'Manage access', url: '/users', kw: 'admin permissions' });
  if (can('create')) {
    commands.push(
      { type: 'Action', label: 'New student', sub: 'Create a student record', url: '/students/new', kw: 'add create' },
      { type: 'Action', label: 'New course', sub: 'Add a course to the catalogue', url: '/courses/new', kw: 'add create' },
      { type: 'Action', label: 'New teacher', sub: 'Add a faculty member', url: '/teachers/new', kw: 'add create' }
    );
  }
  commands.push(
    { type: 'Action', label: 'Export students (CSV)', sub: 'Download spreadsheet', url: '/students/export.csv', kw: 'download csv excel' },
    { type: 'Theme', label: 'Toggle dark mode', sub: 'Switch light / dark', run: function () { var b = $('[data-theme-toggle]'); if (b) b.click(); }, kw: 'theme light night' }
  );

  var items = [];
  var active = 0;
  var reqId = 0;
  var debounce;

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }

  function render(groups) {
    items = [];
    var html = '';
    groups.forEach(function (g) {
      if (!g.items.length) return;
      html += '<li class="palette-group" role="presentation">' + esc(g.name) + '</li>';
      g.items.forEach(function (it) {
        var idx = items.length;
        items.push(it);
        html += '<li class="palette-item" role="option" id="pi-' + idx + '" data-idx="' + idx + '" aria-selected="false">' +
          '<span class="ico"><svg class="i i-sm"><use href="#i-' + (ICONS[it.type] || 'right') + '"/></svg></span>' +
          '<span class="txt"><b>' + esc(it.label) + '</b>' + (it.sub ? '<span>' + esc(it.sub) + '</span>' : '') + '</span>' +
          '<svg class="i i-sm go"><use href="#i-right"/></svg></li>';
      });
    });
    list.innerHTML = html || '<li class="palette-empty">Nothing found. Try a name, a course code or an email.</li>';
    setActive(0);
  }

  function setActive(i) {
    if (!items.length) return;
    active = (i + items.length) % items.length;
    $$('.palette-item', list).forEach(function (el) {
      var on = Number(el.getAttribute('data-idx')) === active;
      el.setAttribute('aria-selected', on ? 'true' : 'false');
      if (on) { el.scrollIntoView({ block: 'nearest' }); input.setAttribute('aria-activedescendant', el.id); }
    });
  }

  function run(it) {
    if (!it) return;
    if (it.run) { palette.close(); it.run(); return; }
    window.location.href = it.url;
  }

  function matchCommands(q) {
    q = q.toLowerCase();
    return commands.filter(function (c) { return (c.label + ' ' + (c.sub || '') + ' ' + (c.kw || '')).toLowerCase().indexOf(q) !== -1; });
  }

  function update() {
    var q = input.value.trim();
    if (!q) {
      render([
        { name: 'Jump to', items: commands.filter(function (c) { return c.type === 'Go' || c.type === 'Account'; }).slice(0, 6) },
        { name: 'Actions', items: commands.filter(function (c) { return c.type === 'Action' || c.type === 'Theme'; }) },
      ]);
      return;
    }
    var cmd = matchCommands(q);
    render([{ name: 'Commands', items: cmd }]);
    clearTimeout(debounce);
    var my = ++reqId;
    debounce = setTimeout(function () {
      fetch('/search?q=' + encodeURIComponent(q), { headers: { Accept: 'application/json' }, credentials: 'same-origin' })
        .then(function (r) { return r.ok ? r.json() : { results: [] }; })
        .then(function (data) {
          if (my !== reqId) return;
          var by = { Course: [], Student: [], Teacher: [] };
          data.results.forEach(function (r) { (by[r.type] || (by[r.type] = [])).push(r); });
          render([
            { name: 'Students', items: by.Student },
            { name: 'Courses', items: by.Course },
            { name: 'Teachers', items: by.Teacher },
            { name: 'Commands', items: cmd },
          ]);
        })
        .catch(function () { /* offline: keep commands */ });
    }, 140);
  }

  function openPalette() {
    if (!palette || palette.open) return;
    document.body.classList.remove('nav-open');
    palette.showModal();
    input.value = '';
    update();
    input.focus();
  }

  if (palette) {
    $$('[data-palette-open]').forEach(function (b) { b.addEventListener('click', openPalette); });
    input.addEventListener('input', update);
    input.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') { e.preventDefault(); setActive(active + 1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(active - 1); }
      else if (e.key === 'Enter') { e.preventDefault(); run(items[active]); }
    });
    list.addEventListener('mousemove', function (e) {
      var li = e.target.closest('.palette-item');
      if (li && Number(li.getAttribute('data-idx')) !== active) setActive(Number(li.getAttribute('data-idx')));
    });
    list.addEventListener('click', function (e) {
      var li = e.target.closest('.palette-item');
      if (li) run(items[Number(li.getAttribute('data-idx'))]);
    });
    palette.addEventListener('click', function (e) { if (e.target === palette) palette.close(); });
  }

  // ---------- Keyboard shortcuts ----------
  var gPressed = 0;
  var GO = { d: '/dashboard', a: '/activity', t: '/teachers', c: '/courses', s: '/students', u: '/users' };
  document.addEventListener('keydown', function (e) {
    var tag = (e.target.tagName || '').toLowerCase();
    var typing = tag === 'input' || tag === 'textarea' || tag === 'select' || e.target.isContentEditable;
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      if (palette) { e.preventDefault(); palette.open ? palette.close() : openPalette(); }
      return;
    }
    if (typing || e.metaKey || e.ctrlKey || e.altKey || document.querySelector('dialog[open]')) return;
    if (e.key === '/') {
      var s = $('[data-search-input]');
      if (s) { e.preventDefault(); s.focus(); s.select(); } else if (palette) { e.preventDefault(); openPalette(); }
      return;
    }
    var k = e.key.toLowerCase();
    if (k === 'g') { gPressed = Date.now(); return; }
    if (gPressed && Date.now() - gPressed < 1200 && GO[k]) {
      gPressed = 0;
      if (k === 'u' && !can('manageUsers')) return;
      window.location.href = GO[k];
    }
    if (k === 'n' && can('create')) {
      var n = $('[data-new]');
      if (n) window.location.href = n.getAttribute('href');
    }
  });

  // ---------- Auto-submit filters (selects) ----------
  $$('[data-autosubmit]').forEach(function (el) {
    el.addEventListener('change', function () { el.form.requestSubmit ? el.form.requestSubmit() : el.form.submit(); });
  });

  // ---------- Password show/hide + strength ----------
  $$('[data-pw-toggle]').forEach(function (btn) {
    var field = btn.parentNode.querySelector('input');
    btn.addEventListener('click', function () {
      var show = field.type === 'password';
      field.type = show ? 'text' : 'password';
      btn.textContent = show ? 'Hide' : 'Show';
    });
  });
  $$('[data-strength-for]').forEach(function (meter) {
    var field = document.getElementById(meter.getAttribute('data-strength-for'));
    if (!field) return;
    field.addEventListener('input', function () {
      var v = field.value, s = 0;
      if (v.length >= 8) s++;
      if (v.length >= 12) s++;
      if (/[A-Z]/.test(v) && /[a-z]/.test(v)) s++;
      if (/\d/.test(v) && /[^A-Za-z0-9]/.test(v)) s++;
      meter.setAttribute('data-score', v ? Math.max(1, s) : 0);
    });
  });

  // ---------- Demo login buttons ----------
  $$('[data-demo]').forEach(function (b) {
    b.addEventListener('click', function () {
      var form = b.closest('form') || $('form[action="/login"]');
      $('input[name=email]', form).value = b.getAttribute('data-email');
      $('input[name=password]', form).value = b.getAttribute('data-password');
      form.requestSubmit ? form.requestSubmit() : form.submit();
    });
  });

  // ---------- Live filter for lists (roster, enrollment picker) ----------
  $$('[data-filter]').forEach(function (inp) {
    var target = document.getElementById(inp.getAttribute('data-filter'));
    if (!target) return;
    inp.addEventListener('input', function () {
      var q = inp.value.trim().toLowerCase();
      $$('[data-text]', target).forEach(function (el) {
        el.hidden = q && el.getAttribute('data-text').toLowerCase().indexOf(q) === -1;
      });
    });
  });

  // ---------- Enrollment picker: running credit total ----------
  var picker = $('[data-picker]');
  if (picker) {
    var max = Number(picker.getAttribute('data-max') || 18);
    var outC = $('[data-sum-courses]'), outCr = $('[data-sum-credits]'), warn = $('[data-sum-warn]');
    var sync = function () {
      var boxes = $$('input[type=checkbox]:checked', picker);
      var cr = boxes.reduce(function (s, b) { return s + Number(b.getAttribute('data-credits') || 0); }, 0);
      outC.textContent = boxes.length;
      outCr.textContent = cr;
      outCr.parentNode.classList.toggle('over', cr > max);
      if (warn) warn.hidden = cr <= max;
    };
    picker.addEventListener('change', function (e) {
      var label = e.target.closest('.pick');
      if (label && label.classList.contains('is-full') && e.target.checked && !e.target.defaultChecked) {
        e.target.checked = false; // no free seats
      }
      sync();
    });
    sync();
  }

  // ---------- Relative timestamps stay fresh ----------
  function ago(d) {
    var s = Math.round((Date.now() - d) / 1000);
    if (s < 45) return 'just now';
    var m = Math.round(s / 60); if (m < 60) return m + ' min ago';
    var h = Math.round(m / 60); if (h < 24) return h + ' h ago';
    var dd = Math.round(h / 24); if (dd < 7) return dd + ' d ago';
    return null;
  }
  setInterval(function () {
    $$('.feed time[datetime]').forEach(function (t) {
      var txt = ago(new Date(t.getAttribute('datetime')).getTime());
      if (txt) t.textContent = txt;
    });
  }, 30000);
})();

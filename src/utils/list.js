// Helpers shared by the list pages: safe regex search, sorting, pagination and CSV export.

function escapeRegex(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Every whitespace-separated term must match at least one of the fields,
// so "maya kho" finds Maya Khoury.
function textFilter(q, fields) {
  const terms = String(q || '').trim().split(/\s+/).filter(Boolean).slice(0, 5);
  if (terms.length === 0) return {};
  return {
    $and: terms.map((t) => {
      const re = new RegExp(escapeRegex(t), 'i');
      return { $or: fields.map((f) => ({ [f]: re })) };
    }),
  };
}

// sortable: { key: ['field', ...] }. Returns the chosen key/dir and a Mongoose sort object.
function sortOptions(query, sortable, defaultKey) {
  const sort = Object.prototype.hasOwnProperty.call(sortable, query.sort) ? query.sort : defaultKey;
  const dir = query.dir === 'desc' ? 'desc' : 'asc';
  const mongoSort = {};
  for (const f of sortable[sort]) mongoSort[f] = dir === 'desc' ? -1 : 1;
  return { sort, dir, mongoSort };
}

async function paginate(Model, filter, query, pageSize = 10) {
  const total = await Model.countDocuments(filter);
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(pages, Math.max(1, parseInt(query.page, 10) || 1));
  return { total, pages, page, pageSize, skip: (page - 1) * pageSize };
}

function csvCell(v) {
  if (v === null || v === undefined) return '';
  let s = String(v);
  // Neutralise spreadsheet formula injection
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

// columns: [[header, row => value], ...]
function sendCsv(res, filename, columns, rows) {
  const lines = [columns.map((c) => csvCell(c[0])).join(',')];
  for (const r of rows) lines.push(columns.map((c) => csvCell(c[1](r))).join(','));
  res.set('Content-Type', 'text/csv; charset=utf-8');
  res.attachment(filename);
  res.send('﻿' + lines.join('\r\n'));
}

module.exports = { escapeRegex, textFilter, sortOptions, paginate, sendCsv };

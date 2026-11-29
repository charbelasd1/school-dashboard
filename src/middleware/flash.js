// Minimal one-time "flash" messages stored in a short-lived cookie.
// (We avoid server-side sessions because authentication is handled entirely by JWT.)
const COOKIE = 'flash';

function flash(req, res, next) {
  res.locals.flash = [];
  if (req.cookies[COOKIE]) {
    try {
      res.locals.flash = JSON.parse(req.cookies[COOKIE]);
    } catch (e) {
      /* ignore malformed cookie */
    }
    res.clearCookie(COOKIE);
  }

  const pending = [];
  req.flash = (type, message) => {
    pending.push({ type, message });
    res.cookie(COOKIE, JSON.stringify(pending), { httpOnly: true, sameSite: 'lax', maxAge: 60 * 1000 });
  };
  next();
}

module.exports = flash;

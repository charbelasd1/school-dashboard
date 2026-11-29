// Authentication (who are you?) and authorization (what may you do?) middleware.
const jwt = require('jsonwebtoken');
const config = require('../config/env');
const User = require('../models/User');
const { hasPermission } = require('../config/roles');

const COOKIE_NAME = 'token';

// Cookie options: httpOnly -> JavaScript in the browser cannot read the token (XSS protection)
//                 sameSite=lax -> cookie not sent on cross-site POSTs (CSRF protection)
//                 secure -> only sent over HTTPS in production
const cookieOptions = {
  httpOnly: true,
  sameSite: 'lax',
  secure: config.isProduction,
  maxAge: 24 * 60 * 60 * 1000, // 1 day, matches the default JWT expiry
};

function signToken(user) {
  return jwt.sign({ sub: user._id.toString(), role: user.role }, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn,
  });
}

function setAuthCookie(res, user) {
  res.cookie(COOKIE_NAME, signToken(user), cookieOptions);
}

function clearAuthCookie(res) {
  const { maxAge, ...opts } = cookieOptions;
  res.clearCookie(COOKIE_NAME, opts);
}

// Runs on every request: if a valid JWT cookie is present, load the user.
// The user is re-read from the database so deleted users or changed roles take effect immediately.
async function loadUser(req, res, next) {
  req.user = null;
  res.locals.currentUser = null;
  res.locals.can = () => false;

  const token = req.cookies[COOKIE_NAME];
  if (!token) return next();

  try {
    const payload = jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] });
    const user = await User.findById(payload.sub);
    if (!user) {
      clearAuthCookie(res);
      return next();
    }
    req.user = user;
    res.locals.currentUser = user;
    res.locals.can = (permission) => hasPermission(user.role, permission);
  } catch (err) {
    // Invalid signature, expired or malformed token -> treat as logged out
    clearAuthCookie(res);
  }
  next();
}

// Blocks access to protected routes when not logged in.
function requireAuth(req, res, next) {
  if (!req.user) {
    req.flash('error', 'Please log in to continue.');
    return res.redirect('/login');
  }
  next();
}

// Only lets through users whose role grants the given permission.
function permit(permission) {
  return (req, res, next) => {
    if (!req.user) return requireAuth(req, res, next);
    if (!hasPermission(req.user.role, permission)) {
      return res.status(403).render('error', {
        title: 'Access denied',
        status: 403,
        message: `Your role (${req.user.role}) is not allowed to perform this action.`,
      });
    }
    next();
  };
}

// Pages like /login and /register should not be shown to someone already logged in.
function guestOnly(req, res, next) {
  if (req.user) return res.redirect('/dashboard');
  next();
}

module.exports = { loadUser, requireAuth, permit, guestOnly, setAuthCookie, clearAuthCookie };

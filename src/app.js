// Express application setup (no database connection here, so the app can be tested in isolation).
const path = require('path');
const express = require('express');
const helmet = require('helmet');
const morgan = require('morgan');
const cookieParser = require('cookie-parser');
const methodOverride = require('method-override');
const config = require('./config/env');
const { loadUser } = require('./middleware/auth');
const flash = require('./middleware/flash');
const { notFound, errorHandler } = require('./middleware/errorHandler');
const { PERMISSIONS } = require('./config/roles');
const format = require('./utils/format');

const app = express();

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.locals.fmt = format; // presentation helpers available in every view
app.locals.demoAccounts = config.demoLogins
  ? [
      { role: 'admin', email: 'admin@school.edu', password: process.env.SEED_ADMIN_PASSWORD || 'Admin123!' },
      { role: 'staff', email: 'staff@school.edu', password: process.env.SEED_STAFF_PASSWORD || 'Staff123!' },
      { role: 'viewer', email: 'viewer@school.edu', password: process.env.SEED_VIEWER_PASSWORD || 'Viewer123!' },
    ]
  : [];
app.set('trust proxy', 1); // Render runs behind a proxy (needed for secure cookies + rate limiting)

// Secure HTTP headers incl. a Content-Security-Policy (only scripts/styles from our own domain).
// upgrade-insecure-requests is disabled locally because the dev server runs on plain http.
app.use(
  helmet({
    contentSecurityPolicy: { directives: { upgradeInsecureRequests: config.isProduction ? [] : null } },
  })
);
if (config.nodeEnv !== 'test') app.use(morgan(config.isProduction ? 'combined' : 'dev'));
app.use(express.urlencoded({ extended: false })); // parse HTML form bodies
app.use(cookieParser());
// HTML forms only support GET/POST: <form method="POST" action="/x?_method=DELETE"> becomes DELETE
app.use(methodOverride((req) => req.query._method));
app.use(express.static(path.join(__dirname, '..', 'public'), { maxAge: config.isProduction ? '1h' : 0 }));

app.use(flash);
app.use(loadUser);
app.use((req, res, next) => {
  res.locals.path = req.path;
  res.locals.query = req.query;
  res.locals.perms = req.user ? PERMISSIONS[req.user.role] || [] : [];
  // Builds a link to the current page with some query parameters changed (sorting, paging, filters)
  res.locals.urlWith = (changes) => {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries({ ...req.query, ...changes })) {
      if (v !== undefined && v !== null && v !== '') params.set(k, v);
    }
    const qs = params.toString();
    return req.path + (qs ? '?' + qs : '');
  };
  next();
});

app.use(require('./routes'));

app.use(notFound);
app.use(errorHandler);

module.exports = app;

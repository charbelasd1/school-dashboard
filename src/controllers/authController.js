// Registration, login and logout.
const User = require('../models/User');
const { setAuthCookie, clearAuthCookie } = require('../middleware/auth');
const { formErrors } = require('../utils/validation');
const { logActivity } = require('../utils/activity');

exports.showRegister = (req, res) => {
  res.render('auth/register', { title: 'Register', values: {}, errors: {} });
};

exports.register = async (req, res) => {
  const { name, email, password, confirmPassword } = req.body;
  const values = { name, email };

  if (password !== confirmPassword) {
    return res.status(400).render('auth/register', {
      title: 'Register',
      values,
      errors: { confirmPassword: 'Passwords do not match' },
    });
  }

  try {
    // Role is NEVER taken from the form (prevents users from registering as admin).
    // The very first account becomes admin so a fresh deployment can be administered;
    // everyone after that starts as a read-only viewer until an admin promotes them.
    const isFirstUser = (await User.estimatedDocumentCount()) === 0;
    const user = await User.create({ name, email, password, role: isFirstUser ? 'admin' : 'viewer' });

    setAuthCookie(res, user);
    await logActivity({ user }, 'register', 'user', user.name, { id: user._id, details: user.role });
    req.flash('success', `Welcome, ${user.name}! Your account was created with the "${user.role}" role.`);
    res.redirect('/dashboard');
  } catch (err) {
    const errors = formErrors(err);
    if (!errors) throw err;
    res.status(400).render('auth/register', { title: 'Register', values, errors });
  }
};

exports.showLogin = (req, res) => {
  res.render('auth/login', { title: 'Log in', values: {}, error: null });
};

exports.login = async (req, res) => {
  const { email = '', password = '' } = req.body;
  // password has select:false, so it must be requested explicitly
  const user = await User.findOne({ email: String(email).toLowerCase().trim() }).select('+password');

  // Same message whether the email or the password is wrong (does not reveal which accounts exist)
  if (!user || !(await user.comparePassword(String(password)))) {
    return res.status(401).render('auth/login', {
      title: 'Log in',
      values: { email },
      error: 'Invalid email or password',
    });
  }

  setAuthCookie(res, user);
  req.flash('success', `Welcome back, ${user.name}!`);
  res.redirect('/dashboard');
};

exports.logout = (req, res) => {
  clearAuthCookie(res);
  req.flash('success', 'You have been logged out.');
  res.redirect('/login');
};

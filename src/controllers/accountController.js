// The signed-in user's own account: profile details and password change.
const User = require('../models/User');
const Activity = require('../models/Activity');
const { PERMISSIONS } = require('../config/roles');
const { formErrors } = require('../utils/validation');

async function render(res, req, status, extra = {}) {
  const [recent, total] = await Promise.all([
    Activity.find({ actor: req.user._id }).sort({ createdAt: -1 }).limit(6).lean(),
    Activity.countDocuments({ actor: req.user._id }),
  ]);
  res.status(status).render('account/index', {
    title: 'Account',
    values: { name: req.user.name, email: req.user.email },
    errors: {},
    pwErrors: {},
    recent,
    total,
    permissions: PERMISSIONS[req.user.role],
    ...extra,
  });
}

exports.show = (req, res) => render(res, req, 200);

exports.updateProfile = async (req, res) => {
  const { name, email } = req.body;
  const original = { name: req.user.name, email: req.user.email };
  try {
    req.user.name = name;
    req.user.email = email;
    await req.user.save();
    req.flash('success', 'Profile updated.');
    res.redirect('/account');
  } catch (err) {
    const errors = formErrors(err);
    if (!errors) throw err;
    Object.assign(req.user, original); // keep the sidebar showing the saved values
    await render(res, req, 400, { values: { name, email }, errors });
  }
};

exports.changePassword = async (req, res) => {
  const { currentPassword = '', newPassword = '', confirmPassword = '' } = req.body;
  const pwErrors = {};
  const user = await User.findById(req.user._id).select('+password');

  if (!(await user.comparePassword(String(currentPassword)))) pwErrors.currentPassword = 'Current password is incorrect';
  if (String(newPassword).length < 8) pwErrors.newPassword = 'Password must be at least 8 characters';
  if (newPassword !== confirmPassword) pwErrors.confirmPassword = 'Passwords do not match';
  if (Object.keys(pwErrors).length) return render(res, req, 400, { pwErrors });

  user.password = newPassword; // re-hashed by the pre('save') hook
  await user.save();
  req.flash('success', 'Password changed.');
  res.redirect('/account');
};

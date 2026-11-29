// Admin-only user management: list accounts, change roles, delete accounts.
const User = require('../models/User');
const Activity = require('../models/Activity');
const { ROLES, PERMISSIONS } = require('../config/roles');
const { logActivity } = require('../utils/activity');

exports.index = async (req, res) => {
  const [users, actions] = await Promise.all([
    User.find().sort({ createdAt: 1 }),
    Activity.aggregate([{ $group: { _id: '$actor', n: { $sum: 1 }, last: { $max: '$createdAt' } } }]),
  ]);
  const stats = Object.fromEntries(actions.map((a) => [String(a._id), a]));
  res.render('users/index', { title: 'Users', users, roles: ROLES, permissions: PERMISSIONS, stats });
};

exports.updateRole = async (req, res) => {
  const { role } = req.body;
  if (req.params.id === req.user.id) {
    req.flash('error', 'You cannot change your own role.');
    return res.redirect('/users');
  }
  if (!ROLES.includes(role)) {
    req.flash('error', 'Invalid role.');
    return res.redirect('/users');
  }
  const user = await User.findByIdAndUpdate(req.params.id, { role }, { new: true, runValidators: true });
  if (user) {
    await logActivity(req, 'role', 'user', user.name, { id: user._id, details: `→ ${user.role}` });
    req.flash('success', `${user.name} is now "${user.role}".`);
  }
  res.redirect('/users');
};

exports.destroy = async (req, res) => {
  if (req.params.id === req.user.id) {
    req.flash('error', 'You cannot delete your own account.');
    return res.redirect('/users');
  }
  const user = await User.findByIdAndDelete(req.params.id);
  if (user) {
    await logActivity(req, 'delete', 'user', user.name, { details: user.email });
    req.flash('success', `User ${user.email} deleted.`);
  }
  res.redirect('/users');
};

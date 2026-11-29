// Records an Activity entry. Logging must never break the request, so errors are swallowed.
const Activity = require('../models/Activity');

async function logActivity(req, action, entity, label, { id, details } = {}) {
  try {
    await Activity.create({
      actor: req.user ? req.user._id : undefined,
      actorName: req.user ? req.user.name : 'System',
      action,
      entity,
      entityId: id,
      label,
      details,
    });
  } catch (err) {
    console.error('Activity log failed:', err.message);
  }
}

module.exports = { logActivity };

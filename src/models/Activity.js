// Activity: an audit trail of who changed what (shown on the dashboard and the /activity page).
const mongoose = require('mongoose');

const activitySchema = new mongoose.Schema(
  {
    actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    actorName: { type: String, default: 'System' },
    action: {
      type: String,
      required: true,
      enum: ['create', 'update', 'delete', 'enroll', 'unenroll', 'role', 'register'],
    },
    entity: { type: String, required: true, enum: ['teacher', 'course', 'student', 'user'] },
    entityId: { type: mongoose.Schema.Types.ObjectId },
    label: { type: String, required: true }, // e.g. "CSC456" or "Maya Khoury"
    details: { type: String }, // optional extra text, e.g. "→ CSC456"
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

activitySchema.index({ createdAt: -1 });

module.exports = mongoose.model('Activity', activitySchema);

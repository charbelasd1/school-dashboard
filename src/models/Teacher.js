// Teacher: the "one" side of the one-to-many relationship (one Teacher -> many Courses).
// Re-used from Project 1.
const mongoose = require('mongoose');

const teacherSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Name is required'], trim: true },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Email is invalid'],
    },
    department: { type: String, trim: true },
    hireDate: { type: Date, default: Date.now },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Virtual (not stored): all courses whose `teacher` field points to this teacher.
teacherSchema.virtual('courses', {
  ref: 'Course',
  localField: '_id',
  foreignField: 'teacher',
});

module.exports = mongoose.model('Teacher', teacherSchema);

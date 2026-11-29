// Course
//  - one-to-many:  one Teacher -> many Courses (each Course stores a `teacher` ObjectId)
//  - many-to-many: Courses <-> Students (the array is stored on Student, see Student.js)
// Re-used from Project 1.
const mongoose = require('mongoose');

const courseSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: [true, 'Code is required'],
      unique: true,
      uppercase: true,
      trim: true,
      match: [/^[A-Z]{2,5}\d{3}$/, 'Code must look like CSC456'],
    },
    title: { type: String, required: [true, 'Title is required'], trim: true },
    credits: {
      type: Number,
      required: [true, 'Credits are required'],
      min: [1, 'Credits must be at least 1'],
      max: [6, 'Credits cannot exceed 6'],
    },
    capacity: {
      type: Number,
      min: [1, 'Capacity must be at least 1'],
      max: [500, 'Capacity cannot exceed 500'],
      default: 30,
    },
    description: { type: String, trim: true, maxlength: [600, 'Description cannot exceed 600 characters'] },
    teacher: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Teacher',
      required: [true, 'Teacher is required'],
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Virtual: students enrolled in this course (Students whose `courses` array contains this _id)
courseSchema.virtual('students', {
  ref: 'Student',
  localField: '_id',
  foreignField: 'courses',
});

module.exports = mongoose.model('Course', courseSchema);

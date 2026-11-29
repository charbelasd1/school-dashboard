const Teacher = require('../models/Teacher');
const Course = require('../models/Course');
const Student = require('../models/Student');
const User = require('../models/User');
const Activity = require('../models/Activity');
const { PERMISSIONS } = require('../config/roles');

exports.index = async (req, res) => {
  const [teachers, courses, students, users, courseList, enrollRows, majorRows, yearRows, unenrolled, activity] =
    await Promise.all([
      Teacher.countDocuments(),
      Course.countDocuments(),
      Student.countDocuments(),
      User.countDocuments(),
      Course.find().select('code title capacity credits teacher').populate('teacher', 'name').lean(),
      Student.aggregate([{ $unwind: '$courses' }, { $group: { _id: '$courses', n: { $sum: 1 } } }]),
      Student.aggregate([{ $group: { _id: '$major', n: { $sum: 1 } } }, { $sort: { n: -1 } }]),
      Student.aggregate([{ $group: { _id: '$year', n: { $sum: 1 } } }, { $sort: { _id: 1 } }]),
      Student.find({ courses: { $size: 0 } }).sort({ createdAt: -1 }).limit(5),
      Activity.find().sort({ createdAt: -1 }).limit(8).lean(),
    ]);

  const enrolledBy = Object.fromEntries(enrollRows.map((r) => [String(r._id), r.n]));
  const courseStats = courseList
    .map((c) => ({ ...c, enrolled: enrolledBy[String(c._id)] || 0 }))
    .sort((a, b) => b.enrolled / b.capacity - a.enrolled / a.capacity || a.code.localeCompare(b.code));

  const totalEnrollments = enrollRows.reduce((s, r) => s + r.n, 0);
  const totalSeats = courseList.reduce((s, c) => s + (c.capacity || 0), 0);
  const unenrolledCount = await Student.countDocuments({ courses: { $size: 0 } });

  // Majors: top 4 + "Other"
  const majors = majorRows.map((m) => ({ label: m._id || 'Undeclared', n: m.n }));
  const topMajors = majors.slice(0, 4);
  const rest = majors.slice(4).reduce((s, m) => s + m.n, 0);
  if (rest) topMajors.push({ label: 'Other', n: rest });

  const years = [1, 2, 3, 4, 5].map((y) => ({ year: y, n: (yearRows.find((r) => r._id === y) || {}).n || 0 }));

  res.render('dashboard', {
    title: 'Dashboard',
    counts: { teachers, courses, students, users },
    totals: {
      enrollments: totalEnrollments,
      seats: totalSeats,
      utilization: totalSeats ? Math.round((totalEnrollments / totalSeats) * 100) : 0,
      avgLoad: students ? (totalEnrollments / students).toFixed(1) : '0.0',
      unenrolled: unenrolledCount,
    },
    courseStats: courseStats.slice(0, 8),
    majors: topMajors,
    years,
    unenrolled,
    activity,
    permissions: PERMISSIONS[req.user.role],
  });
};

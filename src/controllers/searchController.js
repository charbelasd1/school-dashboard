// JSON endpoint used by the ⌘K command palette.
const Teacher = require('../models/Teacher');
const Course = require('../models/Course');
const Student = require('../models/Student');
const { textFilter } = require('../utils/list');
const { yearLabel } = require('../utils/format');

exports.search = async (req, res) => {
  const q = String(req.query.q || '').trim().slice(0, 60);
  if (!q) return res.json({ results: [] });

  const [teachers, courses, students] = await Promise.all([
    Teacher.find(textFilter(q, ['name', 'department', 'email'])).limit(5).select('name department'),
    Course.find(textFilter(q, ['code', 'title'])).limit(5).select('code title credits'),
    Student.find(textFilter(q, ['firstName', 'lastName', 'email', 'major'])).limit(6).select('firstName lastName major year'),
  ]);

  res.json({
    results: [
      ...courses.map((c) => ({ type: 'Course', label: `${c.code} · ${c.title}`, sub: `${c.credits} credits`, url: `/courses/${c._id}` })),
      ...students.map((s) => ({
        type: 'Student',
        label: s.fullName,
        sub: [s.major, yearLabel(s.year)].filter(Boolean).join(' · '),
        url: `/students/${s._id}`,
      })),
      ...teachers.map((t) => ({ type: 'Teacher', label: t.name, sub: t.department || '', url: `/teachers/${t._id}` })),
    ],
  });
};

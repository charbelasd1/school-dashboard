// CRUD for Students + the "enrollments" view that manages Student <-> Course (many-to-many).
const Student = require('../models/Student');
const Course = require('../models/Course');
const { formErrors, toArray } = require('../utils/validation');
const { textFilter, sortOptions, paginate, sendCsv } = require('../utils/list');
const { logActivity } = require('../utils/activity');
const { yearLabel } = require('../utils/format');

const pick = (b) => ({
  firstName: b.firstName,
  lastName: b.lastName,
  email: b.email,
  major: b.major,
  year: b.year || undefined,
});

const SORTABLE = { name: ['lastName', 'firstName'], major: ['major', 'lastName'], year: ['year', 'lastName'] };
const MAX_CREDITS = 18;

function buildFilter(query) {
  const filter = textFilter(query.q, ['firstName', 'lastName', 'email', 'major']);
  if (/^[1-5]$/.test(query.year || '')) filter.year = Number(query.year);
  if (query.major) filter.major = query.major;
  if (query.status === 'unenrolled') filter.courses = { $size: 0 };
  return filter;
}

exports.index = async (req, res) => {
  const filter = buildFilter(req.query);
  const { sort, dir, mongoSort } = sortOptions(req.query, SORTABLE, 'name');
  const pager = await paginate(Student, filter, req.query);
  const [students, majors] = await Promise.all([
    Student.find(filter).sort(mongoSort).skip(pager.skip).limit(pager.pageSize).populate('courses', 'code credits'),
    Student.distinct('major'),
  ]);
  res.render('students/index', {
    title: 'Students',
    students,
    majors: majors.filter(Boolean).sort(),
    q: req.query.q || '',
    year: req.query.year || '',
    major: req.query.major || '',
    status: req.query.status || '',
    sort,
    dir,
    pager,
  });
};

exports.exportCsv = async (req, res) => {
  const students = await Student.find(buildFilter(req.query)).sort({ lastName: 1 }).populate('courses', 'code credits');
  sendCsv(
    res,
    'students.csv',
    [
      ['First name', (s) => s.firstName],
      ['Last name', (s) => s.lastName],
      ['Email', (s) => s.email],
      ['Major', (s) => s.major],
      ['Year', (s) => s.year],
      ['Courses', (s) => s.courses.map((c) => c.code).join(' ')],
      ['Credits', (s) => s.courses.reduce((n, c) => n + c.credits, 0)],
    ],
    students
  );
};

exports.show = async (req, res) => {
  const student = await Student.findById(req.params.id).populate({
    path: 'courses',
    populate: { path: 'teacher', select: 'name department' },
    options: { sort: { code: 1 } },
  });
  if (!student) return notFound(res);
  const totalCredits = student.courses.reduce((sum, c) => sum + c.credits, 0);
  res.render('students/show', { title: student.fullName, student, totalCredits, maxCredits: MAX_CREDITS });
};

exports.newForm = async (req, res) => {
  res.render('students/new', { title: 'New student', student: {}, errors: {}, majors: await majors() });
};

exports.create = async (req, res) => {
  try {
    const student = await Student.create(pick(req.body));
    await logActivity(req, 'create', 'student', student.fullName, { id: student._id, details: yearLabel(student.year) });
    req.flash('success', `Student "${student.fullName}" created.`);
    res.redirect(`/students/${student._id}`);
  } catch (err) {
    const errors = formErrors(err);
    if (!errors) throw err;
    res.status(400).render('students/new', { title: 'New student', student: req.body, errors, majors: await majors() });
  }
};

exports.editForm = async (req, res) => {
  const student = await Student.findById(req.params.id);
  if (!student) return notFound(res);
  res.render('students/edit', { title: `Edit ${student.fullName}`, student, errors: {}, majors: await majors() });
};

exports.update = async (req, res) => {
  try {
    const student = await Student.findByIdAndUpdate(req.params.id, pick(req.body), { new: true, runValidators: true });
    if (!student) return notFound(res);
    await logActivity(req, 'update', 'student', student.fullName, { id: student._id });
    req.flash('success', `Student "${student.fullName}" updated.`);
    res.redirect(`/students/${student._id}`);
  } catch (err) {
    const errors = formErrors(err);
    if (!errors) throw err;
    res.status(400).render('students/edit', {
      title: 'Edit student',
      student: { ...req.body, _id: req.params.id },
      errors,
      majors: await majors(),
    });
  }
};

exports.destroy = async (req, res) => {
  // Enrollments are stored on the student, so deleting the student removes them too.
  const student = await Student.findByIdAndDelete(req.params.id);
  if (!student) return notFound(res);
  await logActivity(req, 'delete', 'student', student.fullName);
  req.flash('success', `Student "${student.fullName}" deleted.`);
  res.redirect('/students');
};

// ---------- Relationship management: a student's enrollments ----------

exports.enrollForm = async (req, res) => {
  const [student, courses, counts] = await Promise.all([
    Student.findById(req.params.id),
    Course.find().sort({ code: 1 }).populate('teacher', 'name'),
    enrollmentCounts(),
  ]);
  if (!student) return notFound(res);
  const enrolled = new Set(student.courses.map(String));
  res.render('students/enroll', {
    title: `Enrollments - ${student.fullName}`,
    student,
    courses,
    enrolled,
    counts,
    maxCredits: MAX_CREDITS,
  });
};

exports.updateEnrollments = async (req, res) => {
  const student = await Student.findById(req.params.id);
  if (!student) return notFound(res);

  // Only keep ids of courses that actually exist
  const requested = toArray(req.body.courses).filter(isObjectId);
  const [valid, counts] = await Promise.all([
    Course.find({ _id: { $in: requested } }).select('_id code capacity'),
    enrollmentCounts(),
  ]);

  // Newly added courses must still have a free seat
  const current = new Set(student.courses.map(String));
  const full = [];
  const keep = valid.filter((c) => {
    const id = String(c._id);
    if (current.has(id) || (counts[id] || 0) < c.capacity) return true;
    full.push(c.code);
    return false;
  });

  const before = new Set(current);
  student.courses = keep.map((c) => c._id);
  await student.save();

  const added = keep.filter((c) => !before.has(String(c._id))).map((c) => c.code);
  const removedCount = [...before].filter((id) => !keep.some((c) => String(c._id) === id)).length;
  if (added.length || removedCount) {
    const parts = [];
    if (added.length) parts.push(`+ ${added.join(', ')}`);
    if (removedCount) parts.push(`− ${removedCount} course(s)`);
    await logActivity(req, 'enroll', 'student', student.fullName, { id: student._id, details: parts.join('  ') });
  }

  if (full.length) req.flash('error', `No seats left in ${full.join(', ')}; those were not added.`);
  req.flash('success', `Enrollments saved: ${student.fullName} is now in ${student.courses.length} course(s).`);
  res.redirect(`/students/${student._id}`);
};

async function enrollmentCounts() {
  const rows = await Student.aggregate([{ $unwind: '$courses' }, { $group: { _id: '$courses', n: { $sum: 1 } } }]);
  return Object.fromEntries(rows.map((r) => [String(r._id), r.n]));
}

async function majors() {
  return (await Student.distinct('major')).filter(Boolean).sort();
}

function isObjectId(id) {
  return /^[a-f\d]{24}$/i.test(id);
}

function notFound(res) {
  return res.status(404).render('error', { title: 'Not found', status: 404, message: 'Student not found.' });
}

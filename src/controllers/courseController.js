// CRUD for Courses + the course "roster" view that manages the Course <-> Student relationship.
const Course = require('../models/Course');
const Teacher = require('../models/Teacher');
const Student = require('../models/Student');
const { formErrors } = require('../utils/validation');
const { textFilter, sortOptions, paginate, sendCsv } = require('../utils/list');
const { logActivity } = require('../utils/activity');

const pick = (b) => ({
  code: b.code,
  title: b.title,
  credits: b.credits,
  capacity: b.capacity || undefined,
  description: b.description,
  teacher: b.teacher || undefined,
});

const SORTABLE = { code: ['code'], title: ['title'], credits: ['credits', 'code'], capacity: ['capacity', 'code'] };

function buildFilter(query) {
  const filter = textFilter(query.q, ['code', 'title']);
  if (query.teacher && /^[a-f\d]{24}$/i.test(query.teacher)) filter.teacher = query.teacher;
  return filter;
}

exports.index = async (req, res) => {
  const filter = buildFilter(req.query);
  const { sort, dir, mongoSort } = sortOptions(req.query, SORTABLE, 'code');
  const pager = await paginate(Course, filter, req.query);
  const [courses, teachers] = await Promise.all([
    Course.find(filter)
      .sort(mongoSort)
      .skip(pager.skip)
      .limit(pager.pageSize)
      .populate('teacher', 'name department email')
      .populate('students', '_id'),
    Teacher.find().sort({ name: 1 }).select('name'),
  ]);
  res.render('courses/index', {
    title: 'Courses',
    courses,
    teachers,
    selectedTeacher: req.query.teacher || '',
    q: req.query.q || '',
    sort,
    dir,
    pager,
  });
};

exports.exportCsv = async (req, res) => {
  const courses = await Course.find(buildFilter(req.query))
    .sort({ code: 1 })
    .populate('teacher', 'name')
    .populate('students', '_id');
  sendCsv(
    res,
    'courses.csv',
    [
      ['Code', (c) => c.code],
      ['Title', (c) => c.title],
      ['Credits', (c) => c.credits],
      ['Teacher', (c) => (c.teacher ? c.teacher.name : '')],
      ['Enrolled', (c) => c.students.length],
      ['Capacity', (c) => c.capacity],
    ],
    courses
  );
};

exports.show = async (req, res) => {
  const course = await Course.findById(req.params.id)
    .populate('teacher')
    .populate({ path: 'students', options: { sort: { lastName: 1 } } });
  if (!course) return notFound(res);
  const byYear = {};
  for (const s of course.students) byYear[s.year] = (byYear[s.year] || 0) + 1;
  res.render('courses/show', { title: course.code, course, byYear });
};

exports.newForm = async (req, res) => {
  const teachers = await Teacher.find().sort({ name: 1 });
  res.render('courses/new', {
    title: 'New course',
    course: { teacher: req.query.teacher, capacity: 30 },
    teachers,
    errors: {},
  });
};

exports.create = async (req, res) => {
  try {
    await assertTeacherExists(req.body.teacher);
    const course = await Course.create(pick(req.body));
    await logActivity(req, 'create', 'course', course.code, { id: course._id, details: course.title });
    req.flash('success', `Course ${course.code} created.`);
    res.redirect(`/courses/${course._id}`);
  } catch (err) {
    const errors = formErrors(err);
    if (!errors) throw err;
    const teachers = await Teacher.find().sort({ name: 1 });
    res.status(400).render('courses/new', { title: 'New course', course: req.body, teachers, errors });
  }
};

exports.editForm = async (req, res) => {
  const [course, teachers] = await Promise.all([Course.findById(req.params.id), Teacher.find().sort({ name: 1 })]);
  if (!course) return notFound(res);
  res.render('courses/edit', { title: `Edit ${course.code}`, course, teachers, errors: {} });
};

exports.update = async (req, res) => {
  try {
    await assertTeacherExists(req.body.teacher);
    const enrolled = await Student.countDocuments({ courses: req.params.id });
    if (req.body.capacity && Number(req.body.capacity) < enrolled) {
      const err = new Error('Capacity too small');
      err.name = 'ValidationError';
      err.errors = { capacity: { message: `${enrolled} students are already enrolled; capacity cannot be lower.` } };
      throw err;
    }
    const course = await Course.findByIdAndUpdate(req.params.id, pick(req.body), { new: true, runValidators: true });
    if (!course) return notFound(res);
    await logActivity(req, 'update', 'course', course.code, { id: course._id, details: course.title });
    req.flash('success', `Course ${course.code} updated.`);
    res.redirect(`/courses/${course._id}`);
  } catch (err) {
    const errors = formErrors(err);
    if (!errors) throw err;
    const teachers = await Teacher.find().sort({ name: 1 });
    res.status(400).render('courses/edit', {
      title: 'Edit course',
      course: { ...req.body, _id: req.params.id },
      teachers,
      errors,
    });
  }
};

exports.destroy = async (req, res) => {
  const course = await Course.findByIdAndDelete(req.params.id);
  if (!course) return notFound(res);
  // Keep the many-to-many relationship consistent: remove the course from every student
  await Student.updateMany({ courses: course._id }, { $pull: { courses: course._id } });
  await logActivity(req, 'delete', 'course', course.code, { details: course.title });
  req.flash('success', `Course ${course.code} deleted.`);
  res.redirect('/courses');
};

// ---------- Relationship management: course roster (Course <-> Students) ----------

exports.roster = async (req, res) => {
  const course = await Course.findById(req.params.id)
    .populate('teacher', 'name')
    .populate({ path: 'students', options: { sort: { lastName: 1 } } });
  if (!course) return notFound(res);
  const enrolledIds = course.students.map((s) => s._id);
  const available = await Student.find({ _id: { $nin: enrolledIds } }).sort({ lastName: 1 });
  res.render('courses/roster', { title: `${course.code} roster`, course, available });
};

exports.addStudent = async (req, res) => {
  const course = await Course.findById(req.params.id);
  if (!course) return notFound(res);
  const enrolled = await Student.countDocuments({ courses: course._id });
  if (enrolled >= course.capacity) {
    req.flash('error', `${course.code} is full (${course.capacity} seats). Raise the capacity to enroll more students.`);
    return res.redirect(`/courses/${course._id}/roster`);
  }
  // $addToSet prevents duplicate enrollments
  const student = await Student.findByIdAndUpdate(req.body.studentId, { $addToSet: { courses: course._id } }).catch(
    () => null
  );
  if (student) {
    await logActivity(req, 'enroll', 'student', student.fullName, { id: student._id, details: course.code });
    req.flash('success', `${student.fullName} enrolled in ${course.code}.`);
  } else req.flash('error', 'Please choose a student.');
  res.redirect(`/courses/${course._id}/roster`);
};

exports.removeStudent = async (req, res) => {
  const course = await Course.findById(req.params.id);
  if (!course) return notFound(res);
  const student = await Student.findByIdAndUpdate(req.params.studentId, { $pull: { courses: course._id } });
  if (student) {
    await logActivity(req, 'unenroll', 'student', student.fullName, { id: student._id, details: course.code });
    req.flash('success', `${student.fullName} removed from ${course.code}.`);
  }
  res.redirect(`/courses/${course._id}/roster`);
};

async function assertTeacherExists(id) {
  if (!id) return; // the "required" validator reports the missing value
  const exists = await Teacher.exists({ _id: id }).catch(() => null);
  if (!exists) {
    const err = new Error('Teacher not found');
    err.name = 'ValidationError';
    err.errors = { teacher: { message: 'Selected teacher does not exist' } };
    throw err;
  }
}

function notFound(res) {
  return res.status(404).render('error', { title: 'Not found', status: 404, message: 'Course not found.' });
}

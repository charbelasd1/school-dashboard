// CRUD for Teachers. A teacher's courses (one-to-many) are shown on the details page.
const Teacher = require('../models/Teacher');
const Course = require('../models/Course');
const Student = require('../models/Student');
const { formErrors } = require('../utils/validation');
const { textFilter, sortOptions, paginate, sendCsv } = require('../utils/list');
const { logActivity } = require('../utils/activity');

const pick = (b) => ({ name: b.name, email: b.email, department: b.department, hireDate: b.hireDate || undefined });

const SORTABLE = { name: ['name'], department: ['department', 'name'], hired: ['hireDate'] };

function buildFilter(query) {
  const filter = textFilter(query.q, ['name', 'department', 'email']);
  if (query.department) filter.department = query.department;
  return filter;
}

exports.index = async (req, res) => {
  const filter = buildFilter(req.query);
  const { sort, dir, mongoSort } = sortOptions(req.query, SORTABLE, 'name');
  const pager = await paginate(Teacher, filter, req.query);
  const [teachers, departments] = await Promise.all([
    Teacher.find(filter).sort(mongoSort).skip(pager.skip).limit(pager.pageSize).populate('courses', 'code'),
    Teacher.distinct('department'),
  ]);
  res.render('teachers/index', {
    title: 'Teachers',
    teachers,
    departments: departments.filter(Boolean).sort(),
    q: req.query.q || '',
    department: req.query.department || '',
    sort,
    dir,
    pager,
  });
};

exports.exportCsv = async (req, res) => {
  const teachers = await Teacher.find(buildFilter(req.query)).sort({ name: 1 }).populate('courses', 'code');
  sendCsv(
    res,
    'teachers.csv',
    [
      ['Name', (t) => t.name],
      ['Email', (t) => t.email],
      ['Department', (t) => t.department],
      ['Hire date', (t) => (t.hireDate ? t.hireDate.toISOString().slice(0, 10) : '')],
      ['Courses', (t) => t.courses.map((c) => c.code).join(' ')],
    ],
    teachers
  );
};

exports.show = async (req, res) => {
  const teacher = await Teacher.findById(req.params.id).populate({ path: 'courses', options: { sort: { code: 1 } } });
  if (!teacher) return notFound(res);
  const courseIds = teacher.courses.map((c) => c._id);
  const counts = await Student.aggregate([
    { $match: { courses: { $in: courseIds } } },
    { $unwind: '$courses' },
    { $match: { courses: { $in: courseIds } } },
    { $group: { _id: '$courses', n: { $sum: 1 } } },
  ]);
  const enrolled = Object.fromEntries(counts.map((c) => [String(c._id), c.n]));
  const uniqueStudents = await Student.countDocuments({ courses: { $in: courseIds } });
  const totalCredits = teacher.courses.reduce((s, c) => s + c.credits, 0);
  res.render('teachers/show', { title: teacher.name, teacher, enrolled, uniqueStudents, totalCredits });
};

exports.newForm = async (req, res) => {
  res.render('teachers/new', { title: 'New teacher', teacher: {}, errors: {}, departments: await departments() });
};

exports.create = async (req, res) => {
  try {
    const teacher = await Teacher.create(pick(req.body));
    await logActivity(req, 'create', 'teacher', teacher.name, { id: teacher._id });
    req.flash('success', `Teacher "${teacher.name}" created.`);
    res.redirect(`/teachers/${teacher._id}`);
  } catch (err) {
    const errors = formErrors(err);
    if (!errors) throw err;
    res.status(400).render('teachers/new', { title: 'New teacher', teacher: req.body, errors, departments: await departments() });
  }
};

exports.editForm = async (req, res) => {
  const teacher = await Teacher.findById(req.params.id);
  if (!teacher) return notFound(res);
  res.render('teachers/edit', { title: `Edit ${teacher.name}`, teacher, errors: {}, departments: await departments() });
};

exports.update = async (req, res) => {
  try {
    const teacher = await Teacher.findByIdAndUpdate(req.params.id, pick(req.body), {
      new: true,
      runValidators: true, // apply schema validation on updates too
    });
    if (!teacher) return notFound(res);
    await logActivity(req, 'update', 'teacher', teacher.name, { id: teacher._id });
    req.flash('success', `Teacher "${teacher.name}" updated.`);
    res.redirect(`/teachers/${teacher._id}`);
  } catch (err) {
    const errors = formErrors(err);
    if (!errors) throw err;
    res.status(400).render('teachers/edit', {
      title: 'Edit teacher',
      teacher: { ...req.body, _id: req.params.id },
      errors,
      departments: await departments(),
    });
  }
};

exports.destroy = async (req, res) => {
  const teacher = await Teacher.findById(req.params.id);
  if (!teacher) return notFound(res);

  // Referential integrity: a course must always have a teacher.
  const courseCount = await Course.countDocuments({ teacher: teacher._id });
  if (courseCount > 0) {
    req.flash('error', `Cannot delete "${teacher.name}": reassign or delete their ${courseCount} course(s) first.`);
    return res.redirect(`/teachers/${teacher._id}`);
  }

  await teacher.deleteOne();
  await logActivity(req, 'delete', 'teacher', teacher.name);
  req.flash('success', `Teacher "${teacher.name}" deleted.`);
  res.redirect('/teachers');
};

async function departments() {
  return (await Teacher.distinct('department')).filter(Boolean).sort();
}

function notFound(res) {
  return res.status(404).render('error', { title: 'Not found', status: 404, message: 'Teacher not found.' });
}

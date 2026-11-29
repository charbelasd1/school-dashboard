// Fills the database with sample data and demo accounts.  Run with:  npm run seed
// WARNING: deletes existing teachers, courses, students, users and activity first.
const mongoose = require('mongoose');
const config = require('./config/env');
const connectDB = require('./config/db');
const Teacher = require('./models/Teacher');
const Course = require('./models/Course');
const Student = require('./models/Student');
const User = require('./models/User');
const Activity = require('./models/Activity');

async function seed() {
  await connectDB(config.mongoUri);

  await Promise.all([
    Teacher.deleteMany({}),
    Course.deleteMany({}),
    Student.deleteMany({}),
    User.deleteMany({}),
    Activity.deleteMany({}),
  ]);

  // User.create runs the pre('save') hook, so passwords are bcrypt-hashed
  const [admin, staff] = await User.create([
    { name: 'Admin User', email: 'admin@school.edu', password: process.env.SEED_ADMIN_PASSWORD || 'Admin123!', role: 'admin' },
    { name: 'Staff User', email: 'staff@school.edu', password: process.env.SEED_STAFF_PASSWORD || 'Staff123!', role: 'staff' },
    { name: 'Viewer User', email: 'viewer@school.edu', password: process.env.SEED_VIEWER_PASSWORD || 'Viewer123!', role: 'viewer' },
  ]);

  const [smith, haddad, nader, aoun, karam] = await Teacher.create([
    { name: 'John Smith', email: 'john.smith@school.edu', department: 'Computer Science', hireDate: '2015-09-01' },
    { name: 'Rima Haddad', email: 'rima.haddad@school.edu', department: 'Mathematics', hireDate: '2018-02-15' },
    { name: 'Omar Nader', email: 'omar.nader@school.edu', department: 'Physics', hireDate: '2021-09-01' },
    { name: 'Hala Aoun', email: 'hala.aoun@school.edu', department: 'Computer Science', hireDate: '2019-09-01' },
    { name: 'Elie Karam', email: 'elie.karam@school.edu', department: 'English', hireDate: '2012-01-10' },
  ]);

  const courses = await Course.create([
    { code: 'CSC456', title: 'Advanced Web Programming', credits: 3, capacity: 8, teacher: smith._id,
      description: 'Full-stack web development with Node.js, Express, MongoDB and server-rendered views.' },
    { code: 'CSC375', title: 'Database Systems', credits: 3, capacity: 10, teacher: smith._id,
      description: 'Relational and document databases, data modelling, indexing and transactions.' },
    { code: 'CSC310', title: 'Algorithms', credits: 3, capacity: 6, teacher: aoun._id,
      description: 'Design and analysis of algorithms: divide and conquer, greedy, dynamic programming, graphs.' },
    { code: 'CSC420', title: 'Machine Learning', credits: 3, capacity: 12, teacher: aoun._id },
    { code: 'MTH201', title: 'Calculus III', credits: 4, capacity: 10, teacher: haddad._id,
      description: 'Multivariable calculus: partial derivatives, multiple integrals and vector calculus.' },
    { code: 'MTH215', title: 'Linear Algebra', credits: 3, capacity: 10, teacher: haddad._id },
    { code: 'PHY101', title: 'General Physics I', credits: 4, capacity: 9, teacher: nader._id },
    { code: 'ENG210', title: 'Technical Writing', credits: 2, capacity: 15, teacher: karam._id,
      description: 'Writing clear documentation, reports and proposals for technical audiences.' },
  ]);
  const c = Object.fromEntries(courses.map((x) => [x.code, x._id]));

  const people = [
    ['Maya', 'Khoury', 'Computer Science', 3, ['CSC456', 'CSC375', 'CSC310']],
    ['Karim', 'Saad', 'Computer Science', 2, ['CSC456', 'MTH201', 'ENG210']],
    ['Lea', 'Nassar', 'Mathematics', 1, ['MTH201', 'MTH215']],
    ['Ziad', 'Haddad', 'Physics', 2, ['PHY101', 'MTH201']],
    ['Nour', 'Fares', 'Computer Science', 4, []],
    ['Sara', 'Abboud', 'Computer Science', 4, ['CSC456', 'CSC420', 'CSC310', 'ENG210']],
    ['Rami', 'Chidiac', 'Computer Science', 3, ['CSC456', 'CSC375', 'CSC310', 'MTH215']],
    ['Yara', 'Gemayel', 'Mathematics', 3, ['MTH215', 'CSC310', 'MTH201']],
    ['Jad', 'Mansour', 'Physics', 1, ['PHY101', 'MTH201']],
    ['Tala', 'Rizk', 'English', 2, ['ENG210']],
    ['Hadi', 'Sleiman', 'Computer Science', 1, ['CSC375', 'MTH201', 'PHY101']],
    ['Lynn', 'Azar', 'Computer Science', 5, ['CSC420', 'CSC456', 'CSC375']],
    ['Omar', 'Tannous', 'Mathematics', 4, ['MTH215', 'CSC420']],
    ['Celine', 'Bou Saab', 'Physics', 3, ['PHY101', 'MTH215', 'CSC310']],
    ['Elias', 'Frem', 'Computer Science', 2, ['CSC456', 'CSC375', 'ENG210']],
    ['Mira', 'Khalil', 'English', 1, []],
    ['Fadi', 'Yammine', 'Computer Science', 3, ['CSC456', 'CSC310', 'PHY101']],
    ['Rita', 'Daher', 'Mathematics', 2, ['MTH201', 'MTH215', 'ENG210']],
  ];
  const students = await Student.create(
    people.map(([firstName, lastName, major, year, codes]) => ({
      firstName,
      lastName,
      email: `${firstName}.${lastName}`.toLowerCase().replace(/\s+/g, '') + '@student.edu',
      major,
      year,
      courses: codes.map((code) => c[code]),
    }))
  );

  // A little history so the activity feed is not empty on first login
  const ago = (min) => new Date(Date.now() - min * 60 * 1000);
  await Activity.insertMany([
    { actor: admin._id, actorName: admin.name, action: 'create', entity: 'teacher', entityId: aoun._id, label: aoun.name, createdAt: ago(60 * 26) },
    { actor: staff._id, actorName: staff.name, action: 'create', entity: 'course', entityId: c.CSC420, label: 'CSC420', details: 'Machine Learning', createdAt: ago(60 * 25) },
    { actor: staff._id, actorName: staff.name, action: 'enroll', entity: 'student', entityId: students[5]._id, label: students[5].fullName, details: '+ CSC420', createdAt: ago(60 * 3) },
    { actor: admin._id, actorName: admin.name, action: 'update', entity: 'course', entityId: c.CSC456, label: 'CSC456', details: 'Advanced Web Programming', createdAt: ago(42) },
    { actor: staff._id, actorName: staff.name, action: 'create', entity: 'student', entityId: students[15]._id, label: students[15].fullName, details: 'Freshman', createdAt: ago(12) },
  ]);

  console.log(`Seed complete: 3 users, 5 teachers, ${courses.length} courses, ${students.length} students`);
  console.log('Demo logins: admin@school.edu / staff@school.edu / viewer@school.edu (passwords from .env or defaults)');
  await mongoose.disconnect();
}

seed().catch(async (err) => {
  console.error(err);
  await mongoose.disconnect();
  process.exit(1);
});

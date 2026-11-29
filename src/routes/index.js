const router = require('express').Router();
const { requireAuth, permit } = require('../middleware/auth');
const dashboard = require('../controllers/dashboardController');
const activity = require('../controllers/activityController');
const search = require('../controllers/searchController');

router.get('/', (req, res) => res.redirect(req.user ? '/dashboard' : '/login'));
router.get('/health', (req, res) => res.json({ status: 'ok' })); // used by Render health checks
router.use('/', require('./authRoutes'));
router.get('/dashboard', requireAuth, permit('read'), dashboard.index);
router.get('/activity', requireAuth, permit('read'), activity.index);
router.get('/search', requireAuth, permit('read'), search.search);
router.use('/account', require('./accountRoutes'));
router.use('/teachers', require('./teacherRoutes'));
router.use('/courses', require('./courseRoutes'));
router.use('/students', require('./studentRoutes'));
router.use('/users', require('./userRoutes'));

module.exports = router;

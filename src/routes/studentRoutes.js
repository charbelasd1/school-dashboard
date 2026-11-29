// /students routes. Every route requires login; the permission depends on the operation.
const router = require('express').Router();
const ctrl = require('../controllers/studentController');
const { requireAuth, permit } = require('../middleware/auth');

router.use(requireAuth);

router.get('/', permit('read'), ctrl.index);
router.get('/export.csv', permit('read'), ctrl.exportCsv);
router.get('/new', permit('create'), ctrl.newForm);
router.post('/', permit('create'), ctrl.create);
router.get('/:id', permit('read'), ctrl.show);
router.get('/:id/edit', permit('update'), ctrl.editForm);
router.put('/:id', permit('update'), ctrl.update);
router.delete('/:id', permit('delete'), ctrl.destroy);

// Relationship management: Student <-> Courses (many-to-many)
router.get('/:id/enroll', permit('enroll'), ctrl.enrollForm);
router.put('/:id/enroll', permit('enroll'), ctrl.updateEnrollments);

module.exports = router;

// /users - admin only
const router = require('express').Router();
const ctrl = require('../controllers/userController');
const { requireAuth, permit } = require('../middleware/auth');

router.use(requireAuth, permit('manageUsers'));

router.get('/', ctrl.index);
router.put('/:id/role', ctrl.updateRole);
router.delete('/:id', ctrl.destroy);

module.exports = router;

// /account - every signed-in user can manage their own profile and password
const router = require('express').Router();
const ctrl = require('../controllers/accountController');
const { requireAuth } = require('../middleware/auth');

router.use(requireAuth);

router.get('/', ctrl.show);
router.put('/', ctrl.updateProfile);
router.put('/password', ctrl.changePassword);

module.exports = router;

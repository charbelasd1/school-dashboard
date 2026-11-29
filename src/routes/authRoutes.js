const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const auth = require('../controllers/authController');
const { guestOnly, requireAuth } = require('../middleware/auth');

// Slow down brute-force password guessing: max 10 login/register attempts per 15 minutes per IP
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  handler: (req, res) =>
    res.status(429).render('error', {
      title: 'Too many attempts',
      status: 429,
      message: 'Too many attempts. Please wait 15 minutes and try again.',
    }),
});

router.get('/register', guestOnly, auth.showRegister);
router.post('/register', guestOnly, authLimiter, auth.register);
router.get('/login', guestOnly, auth.showLogin);
router.post('/login', guestOnly, authLimiter, auth.login);
router.post('/logout', requireAuth, auth.logout);

module.exports = router;

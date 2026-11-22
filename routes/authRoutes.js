// routes/authRoutes.js - /api/auth/...
const router = require('express').Router();
const auth = require('../controllers/authController');
const { protect } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { signupRules, loginRules, profileRules } = require('../middleware/validators');

router.post('/signup', signupRules, validate, auth.signup);
router.post('/login', loginRules, validate, auth.login);
router.post('/logout', auth.logout);
router.get('/me', protect, auth.me);
router.put('/me', protect, profileRules, validate, auth.updateMe);

module.exports = router;

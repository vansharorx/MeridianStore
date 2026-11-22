// routes/adminRoutes.js - /api/admin/...  (admin only)
const router = require('express').Router();
const admin = require('../controllers/adminController');
const { protect, restrictTo } = require('../middleware/auth');

router.get('/stats', protect, restrictTo('admin'), admin.stats);

module.exports = router;

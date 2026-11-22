// routes/couponRoutes.js - /api/coupons/...  (admin only)
const router = require('express').Router();
const coupons = require('../controllers/couponController');
const { protect, restrictTo } = require('../middleware/auth');
const validate = require('../middleware/validate');
const v = require('../middleware/validators');

router.use(protect, restrictTo('admin'));
router.get('/', coupons.list);
router.post('/', v.couponRules, validate, coupons.create);
router.delete('/:id', v.idParam, validate, coupons.remove);

module.exports = router;

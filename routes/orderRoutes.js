// routes/orderRoutes.js - /api/orders/...
const router = require('express').Router();
const orders = require('../controllers/orderController');
const { protect, restrictTo } = require('../middleware/auth');
const validate = require('../middleware/validate');
const v = require('../middleware/validators');

router.post('/quote', v.quoteRules, validate, orders.quote); // price check for the cart (public)

// everything below needs a login
router.use(protect);
router.post('/', v.placeOrderRules, validate, orders.create);
router.get('/', orders.list); // role based: own orders or all orders (admin)
router.get('/:id', v.idParam, validate, orders.getOne);
router.patch('/:id/status', restrictTo('admin'), v.idParam, v.statusRules, validate, orders.updateStatus);

module.exports = router;

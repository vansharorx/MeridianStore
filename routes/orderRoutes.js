
const router = require('express').Router();
const orders = require('../controllers/orderController');
const { protect, restrictTo } = require('../middleware/auth');
const validate = require('../middleware/validate');
const v = require('../middleware/validators');

router.post('/quote', v.quoteRules, validate, orders.quote);


router.use(protect);
router.post('/', v.placeOrderRules, validate, orders.create);
router.get('/', orders.list);
router.get('/:id', v.idParam, validate, orders.getOne);
router.patch('/:id/status', restrictTo('admin'), v.idParam, v.statusRules, validate, orders.updateStatus);

module.exports = router;

// routes/productRoutes.js - /api/products/...   (reads are public, changes are admin only)
const router = require('express').Router();
const products = require('../controllers/productController');
const reviews = require('../controllers/reviewController');
const { protect, restrictTo } = require('../middleware/auth');
const validate = require('../middleware/validate');
const v = require('../middleware/validators');

router.get('/', v.productQueryRules, validate, products.list);
router.get('/meta', products.meta); // must stay above '/:id'
router.get('/:id', v.idParam, validate, products.getOne);

router.post('/', protect, restrictTo('admin'), v.productRules, validate, products.create);
router.put('/:id', protect, restrictTo('admin'), v.idParam, v.productRules, validate, products.update);
router.patch('/:id/stock', protect, restrictTo('admin'), v.idParam, v.stockRules, validate, products.updateStock);
router.delete('/:id', protect, restrictTo('admin'), v.idParam, validate, products.remove);

// reviews of one watch
router.get('/:id/reviews', v.idParam, validate, reviews.list);
router.post('/:id/reviews', protect, v.idParam, v.reviewRules, validate, reviews.create);

module.exports = router;

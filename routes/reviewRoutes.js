// routes/reviewRoutes.js - /api/reviews/...  (deleting a review)
const router = require('express').Router();
const reviews = require('../controllers/reviewController');
const { protect } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { idParam } = require('../middleware/validators');

router.delete('/:id', protect, idParam, validate, reviews.remove);

module.exports = router;

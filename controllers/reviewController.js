// controllers/reviewController.js - star ratings and comments.
const Review = require('../models/Review');
const Product = require('../models/Product');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

// Work out the average rating again and save it on the product (shown on cards)
async function refreshRating(productId) {
  const reviews = await Review.find({ product: productId });
  const count = reviews.length;
  const sum = reviews.reduce((total, r) => total + r.rating, 0);
  const avg = count ? Math.round((sum / count) * 10) / 10 : 0;
  await Product.updateOne({ _id: productId }, { ratingAvg: avg, ratingCount: count });
  return { ratingAvg: avg, ratingCount: count };
}

// GET /api/products/:id/reviews
exports.list = asyncHandler(async (req, res) => {
  const reviews = await Review.find({ product: req.params.id }, { sort: { createdAt: -1 } });
  const product = await Product.findById(req.params.id);
  if (!product) throw new AppError(404, 'Watch not found');
  res.json({ reviews, ratingAvg: product.ratingAvg, ratingCount: product.ratingCount });
});

// POST /api/products/:id/reviews (logged in)
exports.create = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) throw new AppError(404, 'Watch not found');

  // One review per user per watch (the unique index also protects us from a double click)
  if (await Review.findOne({ user: req.user._id, product: product._id })) {
    throw new AppError(409, 'You have already reviewed this watch');
  }
  const review = await Review.create({
    user: req.user._id,
    product: product._id,
    userName: req.user.name,
    rating: req.body.rating,
    comment: req.body.comment,
  });
  const summary = await refreshRating(product._id);
  res.status(201).json({ review, ...summary });
});

// DELETE /api/reviews/:id (the author or an admin)
exports.remove = asyncHandler(async (req, res) => {
  const review = await Review.findById(req.params.id);
  if (!review) throw new AppError(404, 'Review not found');
  if (req.user.role !== 'admin' && String(review.user) !== String(req.user._id)) {
    throw new AppError(403, 'You can only delete your own review');
  }
  await Review.deleteOne({ _id: review._id });
  const summary = await refreshRating(review.product);
  res.json({ message: 'Review deleted', ...summary });
});

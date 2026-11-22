// controllers/couponController.js - admin management of coupon codes.
// (Customers do not call these: they type a code in the cart and /api/orders/quote checks it.)
const Coupon = require('../models/Coupon');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

// GET /api/coupons
exports.list = asyncHandler(async (req, res) => {
  res.json(await Coupon.find({}, { sort: { createdAt: -1 } }));
});

// POST /api/coupons
exports.create = asyncHandler(async (req, res) => {
  const { code, type, value, minOrder, usageLimit, expiresAt, active } = req.body;
  if (type === 'percent' && value > 90) throw new AppError(400, 'A percent coupon cannot be above 90');
  const coupon = await Coupon.create({ code, type, value, minOrder, usageLimit, expiresAt, active });
  res.status(201).json(coupon);
});

// DELETE /api/coupons/:id
exports.remove = asyncHandler(async (req, res) => {
  const coupon = await Coupon.findByIdAndDelete(req.params.id);
  if (!coupon) throw new AppError(404, 'Coupon not found');
  res.json({ message: 'Coupon deleted' });
});

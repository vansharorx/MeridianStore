

const Coupon = require('../models/Coupon');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');


exports.list = asyncHandler(async (req, res) => {
  res.json(await Coupon.find({}, { sort: { createdAt: -1 } }));
});


exports.create = asyncHandler(async (req, res) => {
  const { code, type, value, minOrder, usageLimit, expiresAt, active } = req.body;
  if (type === 'percent' && value > 90) throw new AppError(400, 'A percent coupon cannot be above 90');
  const coupon = await Coupon.create({ code, type, value, minOrder, usageLimit, expiresAt, active });
  res.status(201).json(coupon);
});


exports.remove = asyncHandler(async (req, res) => {
  const coupon = await Coupon.findByIdAndDelete(req.params.id);
  if (!coupon) throw new AppError(404, 'Coupon not found');
  res.json({ message: 'Coupon deleted' });
});

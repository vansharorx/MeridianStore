
const Product = require('../models/Product');
const Review = require('../models/Review');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { escapeRegex } = require('../utils/sanitize');
const { FREE_DELIVERY_ABOVE, SHIPPING_FEE } = require('../config/env');


const SORTS = {
  asc: { price: 1 },
  'price-asc': { price: 1 },
  desc: { price: -1 },
  'price-desc': { price: -1 },
  rating: { ratingAvg: -1, ratingCount: -1 },
  newest: { createdAt: -1 },
  name: { name: 1 },
};


exports.list = asyncHandler(async (req, res) => {
  const { category, minPrice, maxPrice, sort, q, ids } = req.query;
  const page = req.query.page || 1;
  const limit = req.query.limit || 8;


  const filter = {};
  if (category) filter.category = category;
  if (ids) filter._id = { $in: ids.split(',') };
  if (q) {
    const regex = new RegExp(escapeRegex(q), 'i');
    filter.$or = [{ name: regex }, { description: regex }, { category: regex }];
  }
  if (minPrice !== undefined || maxPrice !== undefined) {
    filter.price = {};
    if (minPrice !== undefined) filter.price.$gte = minPrice;
    if (maxPrice !== undefined) filter.price.$lte = maxPrice;
  }

  const sortBy = SORTS[sort] || { createdAt: 1, _id: 1 };
  const total = await Product.count(filter);
  const products = await Product.find(filter, { sort: sortBy, skip: (page - 1) * limit, limit });

  res.json({ products, page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) });
});


exports.meta = asyncHandler(async (req, res) => {
  const categories = (await Product.distinct('category')).sort();
  const cheapest = await Product.findOne({}, { sort: { price: 1 } });
  const dearest = await Product.findOne({}, { sort: { price: -1 } });
  res.json({
    categories,
    minPrice: cheapest ? cheapest.price : 0,
    maxPrice: dearest ? dearest.price : 0,
    freeDeliveryAbove: FREE_DELIVERY_ABOVE,
    shippingFee: SHIPPING_FEE,
  });
});


exports.getOne = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) throw new AppError(404, 'Watch not found');
  res.json(product);
});


exports.create = asyncHandler(async (req, res) => {
  const product = await Product.create(pick(req.body));
  res.status(201).json(product);
});


exports.update = asyncHandler(async (req, res) => {

  const product = await Product.findByIdAndUpdate(req.params.id, pick(req.body));
  if (!product) throw new AppError(404, 'Watch not found');
  res.json(product);
});


exports.updateStock = asyncHandler(async (req, res) => {
  const product = await Product.findByIdAndUpdate(req.params.id, { stock: req.body.stock });
  if (!product) throw new AppError(404, 'Watch not found');
  res.json(product);
});


exports.remove = asyncHandler(async (req, res) => {
  const product = await Product.findByIdAndDelete(req.params.id);
  if (!product) throw new AppError(404, 'Watch not found');
  await Review.deleteMany({ product: product._id });
  res.json({ message: 'Watch deleted' });
});


function pick(body) {
  return {
    name: body.name,
    category: body.category,
    price: body.price,
    stock: body.stock,
    description: body.description || '',
    style: body.style,
    dial: body.dial,
    badge: body.badge || '',
    compareAt: body.compareAt || 0,
    options: body.options,
  };
}

// controllers/orderController.js - quote, place, list, view and update orders.
const Order = require('../models/Order');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { buildQuote } = require('../services/pricingService');
const { placeOrder } = require('../services/orderService');

// Replace each order's "user" id with { id, name, email } (the admin screens show who ordered).
async function withUsers(orders) {
  const ids = [...new Set(orders.map((o) => o.user))];
  const users = await User.find({ _id: { $in: ids } });
  const byId = new Map(users.map((u) => [u._id, u]));
  for (const order of orders) {
    const u = byId.get(order.user);
    order.user = u ? { id: u._id, name: u.name, email: u.email } : { id: order.user };
  }
  return orders;
}

// POST /api/orders/quote - the cart page asks "what is my total?" (nothing is saved)
exports.quote = asyncHandler(async (req, res) => {
  const q = await buildQuote(req.body.items, req.body.couponCode);
  res.json({
    lines: q.lines,
    issues: q.issues,
    subtotal: q.subtotal,
    discount: q.discount,
    shipping: q.shipping,
    total: q.total,
    couponCode: q.couponCode,
    freeDeliveryAbove: q.freeDeliveryAbove,
  });
});

// POST /api/orders - place an order (logged-in users only)
exports.create = asyncHandler(async (req, res) => {
  const order = await placeOrder(req.user, req.body);
  res.status(201).json(order);
});

// GET /api/orders - a user sees ONLY their own orders, an admin sees all of them
exports.list = asyncHandler(async (req, res) => {
  const filter = req.user.role === 'admin' ? {} : { user: req.user._id };
  if (req.user.role === 'admin' && req.query.status) filter.status = String(req.query.status);
  const orders = await Order.find(filter, { sort: { createdAt: -1 }, limit: 200 });
  res.json(await withUsers(orders));
});

// GET /api/orders/:id - the owner or an admin
exports.getOne = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id);
  if (!order) throw new AppError(404, 'Order not found');
  if (req.user.role !== 'admin' && order.user !== String(req.user._id)) {
    throw new AppError(403, 'This is not your order');
  }
  const [withUser] = await withUsers([order]);
  res.json(withUser);
});

// PATCH /api/orders/:id/status (admin) - Placed -> Packed -> Shipped -> Delivered
exports.updateStatus = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id);
  if (!order) throw new AppError(404, 'Order not found');
  if (order.status === req.body.status) return res.json(order);
  const history = [...order.statusHistory, { status: req.body.status, at: new Date() }];
  res.json(await Order.findByIdAndUpdate(order._id, { status: req.body.status, statusHistory: history }));
});

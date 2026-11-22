// controllers/adminController.js - sales statistics for the admin dashboard.
const Order = require('../models/Order');
const Product = require('../models/Product');
const User = require('../models/User');
const asyncHandler = require('../utils/asyncHandler');

const LOW_STOCK_LIMIT = 3; // "low stock" means 3 or fewer left

// GET /api/admin/stats
exports.stats = asyncHandler(async (req, res) => {
  const orders = await Order.find();
  const products = await Product.find();

  // total revenue and number of orders
  const totalRevenue = orders.reduce((sum, o) => sum + o.total, 0);

  // units sold per watch -> best seller and top 5
  const sold = {};
  for (const order of orders) {
    for (const item of order.items) sold[item.name] = (sold[item.name] || 0) + item.qty;
  }
  const ranking = Object.entries(sold)
    .map(([name, units]) => ({ name, units }))
    .sort((a, b) => b.units - a.units);

  // revenue of the last 7 days (for the line chart)
  const days = [];
  for (let i = 6; i >= 0; i--) {
    const day = new Date();
    day.setDate(day.getDate() - i);
    days.push({ date: day.toISOString().slice(0, 10), revenue: 0, orders: 0 });
  }
  for (const order of orders) {
    const slot = days.find((d) => d.date === new Date(order.createdAt).toISOString().slice(0, 10));
    if (slot) {
      slot.revenue += order.total;
      slot.orders += 1;
    }
  }

  const statusCounts = { Placed: 0, Packed: 0, Shipped: 0, Delivered: 0 };
  orders.forEach((o) => (statusCounts[o.status] += 1));

  const lowStock = products
    .filter((p) => p.stock <= LOW_STOCK_LIMIT)
    .sort((a, b) => a.stock - b.stock)
    .map((p) => ({ id: String(p._id), name: p.name, stock: p.stock }));

  res.json({
    totalRevenue,
    totalOrders: orders.length,
    totalProducts: products.length,
    totalCustomers: await User.count({ role: 'user' }),
    bestSelling: ranking[0] || null,
    topProducts: ranking.slice(0, 5),
    lowStock,
    revenueByDay: days,
    statusCounts,
  });
});

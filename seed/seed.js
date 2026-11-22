// seed/seed.js - run with:  npm run seed
// Loads the V2 products from data/products.json into the database and creates demo data:
//   admin account, a demo customer, 2 coupons, a few reviews and 2 sample orders.
// The server runs this by itself on the first start. Run it by hand to RESET the demo data.
// WARNING: it clears users, products, coupons, reviews and orders first.
const path = require('path');
const connectDB = require('../config/db');
const Product = require('../models/Product');
const User = require('../models/User');
const Coupon = require('../models/Coupon');
const Review = require('../models/Review');
const Order = require('../models/Order');

// In V2 the SVG style came from a hardcoded id -> style map. Now each product stores its own "style".
const OLD_STYLES = { 1: 'chrono', 2: 'diver', 3: 'field', 4: 'moon', 5: 'chrono', 6: 'diver', 7: 'dress', 8: 'pilot' };

async function upsertUser(name, email, password, role, address) {
  return User.create({ name, email, password, role, address }); // password is hashed by the model
}

async function runSeed() {
  // ---------- products ----------
  const oldProducts = require(path.join('..', 'data', 'products.json'));
  await Product.deleteMany({});
  const products = [];
  for (const p of oldProducts) {
    products.push(
      await Product.create({
        name: p.name,
        category: p.category,
        price: p.price,
        stock: p.stock,
        description: p.description,
        options: p.options,
        dial: p.dial,
        compareAt: p.compareAt || 0,
        badge: p.badge || '',
        style: OLD_STYLES[p.id] || 'dress',
      })
    );
  }

  // ---------- users ----------
  await User.deleteMany({}); // start clean so the seed can be run again and again
  const admin = await upsertUser(
    'Meridian Admin',
    'admin@meridian.com',
    'Admin@123',
    'admin',
    'Meridian HQ, Chitkara University, Rajpura, Punjab'
  );
  const demo = await upsertUser(
    'Demo Customer',
    'demo@meridian.com',
    'Demo@1234',
    'user',
    'House 12, Model Town, Ludhiana, Punjab 141002'
  );
  const aarav = await upsertUser(
    'Aarav Singh',
    'aarav@meridian.com',
    'Aarav@1234',
    'user',
    'Sector 17, Chandigarh 160017'
  );

  // ---------- coupons ----------
  await Coupon.deleteMany({});
  const inThreeMonths = new Date(Date.now() + 90 * 24 * 3600 * 1000);
  await Coupon.createMany([
    { code: 'MERIDIAN10', type: 'percent', value: 10, minOrder: 0, usageLimit: 100, expiresAt: inThreeMonths },
    { code: 'WELCOME500', type: 'flat', value: 500, minOrder: 3000, usageLimit: 50, expiresAt: inThreeMonths },
  ]);

  // ---------- reviews (the average rating is stored on the product) ----------
  await Review.deleteMany({});
  const byName = (n) => products.find((p) => p.name === n);
  const reviewData = [
    [demo, 'Chronograph Elite', 5, 'Beautiful watch. The dial looks even better in real life.'],
    [aarav, 'Chronograph Elite', 4, 'Great finish and very comfortable strap.'],
    [demo, 'Harbor Diver', 5, 'Solid diver. The bezel feels premium.'],
    [aarav, 'Field Classic', 4, 'Simple, readable and light. Good for daily wear.'],
    [demo, 'Aurora Moonphase', 5, 'The moonphase complication is gorgeous.'],
  ];
  for (const [user, name, rating, comment] of reviewData) {
    await Review.create({ user: user._id, product: byName(name)._id, userName: user.name, rating, comment });
  }
  for (const p of products) {
    const list = await Review.find({ product: p._id });
    if (!list.length) continue;
    const avg = list.reduce((s, r) => s + r.rating, 0) / list.length;
    await Product.updateOne({ _id: p._id }, { ratingAvg: Math.round(avg * 10) / 10, ratingCount: list.length });
  }

  // ---------- two sample orders for the demo customer ----------
  await Order.deleteMany({});
  const daysAgo = (n) => new Date(Date.now() - n * 24 * 3600 * 1000);
  const chrono = byName('Chronograph Elite');
  const field = byName('Field Classic');
  await Order.createMany([
    {
      orderNumber: 'MER-SEED-0001',
      user: demo._id,
      status: 'Delivered',
      customer: { name: demo.name, address: demo.address },
      items: [
        { product: chrono._id, name: chrono.name, options: { Case: 'Gold', Strap: 'Leather' }, qty: 1, price: 5300 },
      ],
      subtotal: 5300,
      discount: 0,
      shipping: 0,
      total: 5300,
      createdAt: daysAgo(6),
      statusHistory: [
        { status: 'Placed', at: daysAgo(6) },
        { status: 'Packed', at: daysAgo(5) },
        { status: 'Shipped', at: daysAgo(4) },
        { status: 'Delivered', at: daysAgo(2) },
      ],
    },
    {
      orderNumber: 'MER-SEED-0002',
      user: demo._id,
      status: 'Shipped',
      customer: { name: demo.name, address: demo.address },
      items: [
        { product: field._id, name: field.name, options: { Case: 'Steel', Strap: 'Leather' }, qty: 1, price: 2900 },
      ],
      subtotal: 2900,
      discount: 0,
      shipping: 199,
      total: 3099,
      createdAt: daysAgo(2),
      statusHistory: [
        { status: 'Placed', at: daysAgo(2) },
        { status: 'Packed', at: daysAgo(1) },
        { status: 'Shipped', at: daysAgo(0) },
      ],
    },
  ]);

  return { products: products.length, admin: admin.email };
}

// Run directly: "node seed/seed.js"
if (require.main === module) {
  connectDB()
    .then(runSeed)
    .then((info) => {
      console.log('Seed finished: ' + info.products + ' products, 3 users, 2 coupons, 5 reviews, 2 orders.');
      console.log('Admin login:  admin@meridian.com / Admin@123');
      console.log('Demo login:   demo@meridian.com / Demo@1234');
    })
    .catch((err) => {
      console.error('Seed failed:', err.message);
      process.exit(1);
    });
}

module.exports = runSeed;

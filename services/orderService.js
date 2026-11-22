// services/orderService.js - the business rules for placing an order safely.
const crypto = require('crypto');
const Product = require('../models/Product');
const Coupon = require('../models/Coupon');
const Order = require('../models/Order');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const { buildQuote } = require('./pricingService');

// Unique order number like MER-20261114-K7Q2ZP (date + 6 random characters).
// The unique index on orderNumber is the final guard; we retry if a clash ever happens.
function makeOrderNumber() {
  const date = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let random = '';
  for (const byte of crypto.randomBytes(6)) random += letters[byte % letters.length];
  return 'MER-' + date + '-' + random;
}

// Put stock back (used when something fails half way)
async function giveStockBack(taken) {
  for (const [id, qty] of taken) {
    await Product.updateOne({ _id: id }, { $inc: { stock: qty } });
  }
}

// Orders are processed one at a time inside this server process (a very small "queue").
// This keeps the stock check + stock reduction safe. The embedded database lives inside this one
// process, so this queue is all the protection we need (run ONE server per storage folder).
// The "stock: { $gte: qty }" filter below is an extra guard: the update only happens if enough stock is left.
let queue = Promise.resolve();
function placeOrder(user, body) {
  const job = queue.then(() => placeOrderNow(user, body));
  queue = job.catch(() => {}); // a failed order must not block the next one
  return job;
}

async function placeOrderNow(user, body) {
  // 1. Server-side prices, discount, totals and stock check
  const quote = await buildQuote(body.items, body.couponCode);
  if (quote.issues.length > 0) throw new AppError(409, quote.issues[0].message);

  // 2. Reduce stock. Each update only works if enough stock is STILL there ($gte),
  //    so two people buying the last watch at the same time cannot both succeed.
  const taken = [];
  for (const [id, qty] of quote.wanted) {
    const done = await Product.findOneAndUpdate({ _id: id, stock: { $gte: qty } }, { $inc: { stock: -qty } });
    if (!done) {
      await giveStockBack(taken); // undo what we already took
      throw new AppError(409, 'Someone just bought the last stock. Please check your cart again.');
    }
    taken.push([id, qty]);
  }

  // 3. Count the coupon use (also guarded against the usage limit)
  let couponUsed = false;
  if (quote.coupon) {
    const filter = { _id: quote.coupon._id };
    if (quote.coupon.usageLimit > 0) filter.usedCount = { $lt: quote.coupon.usageLimit };
    const done = await Coupon.findOneAndUpdate(filter, { $inc: { usedCount: 1 } });
    if (!done) {
      await giveStockBack(taken);
      throw new AppError(409, 'This coupon has reached its usage limit');
    }
    couponUsed = true;
  }

  // 4. Save the order. If saving fails, undo stock and coupon so nothing is lost.
  try {
    let order = null;
    for (let attempt = 0; attempt < 5 && !order; attempt++) {
      try {
        order = await Order.create({
          orderNumber: makeOrderNumber(),
          user: user._id,
          customer: body.customer,
          items: quote.lines,
          subtotal: quote.subtotal,
          discount: quote.discount,
          couponCode: quote.couponCode,
          shipping: quote.shipping,
          total: quote.total,
          status: 'Placed',
          statusHistory: [{ status: 'Placed' }],
        });
      } catch (err) {
        if (err.code !== 11000) throw err; // only retry on a duplicate order number
      }
    }
    if (!order) throw new AppError(500, 'Could not create a unique order number');

    // Remember the address for next time if the customer wants it
    if (body.saveAddress !== false) {
      await User.updateOne({ _id: user._id }, { address: body.customer.address });
    }
    return order;
  } catch (err) {
    await giveStockBack(taken);
    if (couponUsed) await Coupon.updateOne({ _id: quote.coupon._id }, { $inc: { usedCount: -1 } });
    throw err;
  }
}

module.exports = { placeOrder };

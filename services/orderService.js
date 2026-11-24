
const crypto = require('crypto');
const Product = require('../models/Product');
const Coupon = require('../models/Coupon');
const Order = require('../models/Order');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const { buildQuote } = require('./pricingService');



function makeOrderNumber() {
  const date = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let random = '';
  for (const byte of crypto.randomBytes(6)) random += letters[byte % letters.length];
  return 'MER-' + date + '-' + random;
}


async function giveStockBack(taken) {
  for (const [id, qty] of taken) {
    await Product.updateOne({ _id: id }, { $inc: { stock: qty } });
  }
}





let queue = Promise.resolve();
function placeOrder(user, body) {
  const job = queue.then(() => placeOrderNow(user, body));
  queue = job.catch(() => {});
  return job;
}

async function placeOrderNow(user, body) {

  const quote = await buildQuote(body.items, body.couponCode);
  if (quote.issues.length > 0) throw new AppError(409, quote.issues[0].message);



  const taken = [];
  for (const [id, qty] of quote.wanted) {
    const done = await Product.findOneAndUpdate({ _id: id, stock: { $gte: qty } }, { $inc: { stock: -qty } });
    if (!done) {
      await giveStockBack(taken);
      throw new AppError(409, 'Someone just bought the last stock. Please check your cart again.');
    }
    taken.push([id, qty]);
  }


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
        if (err.code !== 11000) throw err;
      }
    }
    if (!order) throw new AppError(500, 'Could not create a unique order number');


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

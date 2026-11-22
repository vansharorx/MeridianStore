// services/pricingService.js - ALL money calculations happen here, on the server.
// The browser only sends product ids, options and quantities. We look the prices up
// in the database, so nobody can fake a price or a discount.
const Product = require('../models/Product');
const Coupon = require('../models/Coupon');
const AppError = require('../utils/AppError');
const { FREE_DELIVERY_ABOVE, SHIPPING_FEE } = require('../config/env');

// Price of ONE watch = base price + the extra of each chosen option
function calculateUnitPrice(product, chosen) {
  let total = product.price;
  for (const group of ['Case', 'Strap']) {
    const option = product.options[group].find((o) => o.name === chosen[group]);
    if (!option) throw new AppError(400, 'Choose a valid ' + group + ' for ' + product.name);
    total += option.extra;
  }
  return total;
}

// Check a coupon code against the rules (exists, active, not expired, usage limit, minimum order).
// Returns the coupon document or throws a 400 with a clear message.
async function findValidCoupon(code, subtotal) {
  const coupon = await Coupon.findOne({ code: String(code).trim().toUpperCase() });
  if (!coupon) throw new AppError(400, 'Invalid coupon code');
  if (!coupon.active) throw new AppError(400, 'This coupon is not active');
  if (coupon.expiresAt && coupon.expiresAt < new Date()) throw new AppError(400, 'This coupon has expired');
  if (coupon.usageLimit > 0 && coupon.usedCount >= coupon.usageLimit)
    throw new AppError(400, 'This coupon has reached its usage limit');
  if (subtotal < coupon.minOrder)
    throw new AppError(400, 'This coupon needs a minimum order of Rs. ' + coupon.minOrder);
  return coupon;
}

function calculateDiscount(coupon, subtotal) {
  if (!coupon) return 0;
  const amount = coupon.type === 'percent' ? Math.floor((subtotal * coupon.value) / 100) : coupon.value;
  return Math.min(amount, subtotal); // a discount can never be bigger than the cart
}

// Builds the full price breakdown for a cart.
// items: [{ productId, qty, options }]   couponCode: optional string
async function buildQuote(items, couponCode) {
  const ids = [...new Set(items.map((i) => String(i.productId)))];
  const products = await Product.find({ _id: { $in: ids } });
  const byId = new Map(products.map((p) => [String(p._id), p]));

  const lines = [];
  const wanted = new Map(); // productId -> TOTAL quantity over all cart lines of that watch
  let subtotal = 0;

  for (const item of items) {
    const product = byId.get(String(item.productId));
    if (!product) throw new AppError(404, 'A watch in your cart no longer exists');
    const price = calculateUnitPrice(product, item.options);
    subtotal += price * item.qty;
    wanted.set(String(product._id), (wanted.get(String(product._id)) || 0) + item.qty);
    lines.push({
      product: product._id,
      name: product.name,
      options: { Case: item.options.Case, Strap: item.options.Strap },
      qty: item.qty,
      price,
    });
  }

  // Stock check. The same watch can be on several cart lines (Gold + Steel ...),
  // so we compare the TOTAL wanted quantity with the stock, not each line alone.
  const issues = [];
  for (const [id, qty] of wanted) {
    const product = byId.get(id);
    if (product.stock < qty) {
      issues.push({
        productId: id,
        message:
          product.stock === 0
            ? product.name + ' is out of stock'
            : 'Only ' + product.stock + ' left of ' + product.name,
      });
    }
  }

  let coupon = null;
  let discount = 0;
  if (couponCode) {
    coupon = await findValidCoupon(couponCode, subtotal);
    discount = calculateDiscount(coupon, subtotal);
  }

  const afterDiscount = subtotal - discount;
  const shipping = afterDiscount >= FREE_DELIVERY_ABOVE ? 0 : SHIPPING_FEE;

  return {
    lines,
    wanted,
    issues,
    coupon,
    subtotal,
    discount,
    shipping,
    total: afterDiscount + shipping,
    couponCode: coupon ? coupon.code : '',
    freeDeliveryAbove: FREE_DELIVERY_ABOVE,
  };
}

module.exports = { buildQuote, calculateUnitPrice, findValidCoupon, calculateDiscount };

// middleware/validators.js - express-validator rules for every route that accepts input.
// Each export is an array of rules. The route puts it BEFORE the controller, followed by
// the "validate" middleware that stops the request if a rule failed.
//   .trim() / customSanitizer(cleanText) = sanitization     .isXxx() = validation
const { body, param, query } = require('express-validator');
const { cleanText } = require('../utils/sanitize');
const Product = require('../models/Product');
const Order = require('../models/Order');

const text = (field, label, min, max) =>
  body(field)
    .isString()
    .withMessage(label + ' must be text')
    .customSanitizer(cleanText)
    .isLength({ min, max })
    .withMessage(label + ' must be ' + min + '-' + max + ' characters');

const hex = (field, label) =>
  body(field)
    .isString()
    .matches(/^#[0-9a-fA-F]{6}$/)
    .withMessage(label + ' must be a color like #1c2541');

// ---------- id in the URL ----------
// ids are 24 hex characters (same shape as a MongoDB ObjectId, see db/index.js)
const idParam = [param('id').isMongoId().withMessage('Invalid id')];

// ---------- auth ----------
const signupRules = [
  text('name', 'Name', 2, 60),
  body('email')
    .isString()
    .trim()
    .toLowerCase()
    .isEmail()
    .withMessage('Enter a valid email address')
    .isLength({ max: 100 }),
  body('password')
    .isString()
    .withMessage('Password is required')
    .isLength({ min: 8, max: 64 })
    .withMessage('Password must be 8-64 characters')
    .matches(/[A-Za-z]/)
    .withMessage('Password needs at least one letter')
    .matches(/[0-9]/)
    .withMessage('Password needs at least one number'),
  body('address').optional({ values: 'falsy' }).isString().customSanitizer(cleanText).isLength({ max: 300 }),
];

const loginRules = [
  body('email').isString().trim().toLowerCase().isEmail().withMessage('Enter a valid email address'),
  body('password').isString().notEmpty().withMessage('Password is required'),
];

const profileRules = [
  text('name', 'Name', 2, 60),
  body('address')
    .optional({ values: 'falsy' })
    .isString()
    .customSanitizer(cleanText)
    .isLength({ max: 300 })
    .withMessage('Address is too long'),
];

// ---------- products ----------
const optionRules = (group) => [
  body('options.' + group)
    .isArray({ min: 1, max: 6 })
    .withMessage(group + ' needs 1 to 6 options'),
  body('options.' + group + '.*.name')
    .isString()
    .customSanitizer(cleanText)
    .isLength({ min: 1, max: 20 })
    .withMessage(group + ' option name must be 1-20 characters'),
  body('options.' + group + '.*.color')
    .isString()
    .matches(/^#[0-9a-fA-F]{6}$/)
    .withMessage(group + ' option color must look like #c4c8cc'),
  body('options.' + group + '.*.extra')
    .isFloat({ min: -100000, max: 100000 })
    .withMessage(group + ' option extra price must be a number')
    .toFloat(),
];

const productRules = [
  text('name', 'Name', 2, 80),
  text('category', 'Category', 2, 30),
  body('price').isFloat({ min: 1, max: 10000000 }).withMessage('Price must be a number above 0').toFloat(),
  body('stock').isInt({ min: 0, max: 100000 }).withMessage('Stock must be a whole number (0 or more)').toInt(),
  body('description')
    .optional({ values: 'falsy' })
    .isString()
    .customSanitizer(cleanText)
    .isLength({ max: 600 })
    .withMessage('Description is too long (max 600)'),
  body('style')
    .isIn(Product.STYLES)
    .withMessage('Style must be one of: ' + Product.STYLES.join(', ')),
  hex('dial', 'Dial color'),
  body('badge')
    .optional({ values: 'falsy' })
    .isString()
    .customSanitizer(cleanText)
    .isLength({ max: 12 })
    .withMessage('Badge is too long (max 12)'),
  body('compareAt')
    .optional({ values: 'falsy' })
    .isFloat({ min: 0, max: 10000000 })
    .withMessage('Compare-at price must be a number')
    .toFloat(),
  ...optionRules('Case'),
  ...optionRules('Strap'),
];

const stockRules = [
  body('stock').isInt({ min: 0, max: 100000 }).withMessage('Stock must be a whole number (0 or more)').toInt(),
];

// GET /api/products?category=&minPrice=&maxPrice=&sort=&page=&limit=&q=
const productQueryRules = [
  query('page').optional().isInt({ min: 1 }).withMessage('page must be 1 or more').toInt(),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('limit must be 1-100').toInt(),
  query('minPrice')
    .optional({ values: 'falsy' })
    .isFloat({ min: 0 })
    .withMessage('minPrice must be a number')
    .toFloat(),
  query('maxPrice')
    .optional({ values: 'falsy' })
    .isFloat({ min: 0 })
    .withMessage('maxPrice must be a number')
    .toFloat(),
  query('sort')
    .optional()
    .isIn(['', 'featured', 'asc', 'desc', 'price-asc', 'price-desc', 'rating', 'newest', 'name'])
    .withMessage('Unknown sort option'),
  query('category').optional().isString().customSanitizer(cleanText).isLength({ max: 30 }),
  query('q')
    .optional()
    .isString()
    .customSanitizer(cleanText)
    .isLength({ max: 50 })
    .withMessage('Search text is too long'),
  // ids=a,b,c : used by the wishlist and recently viewed strip to load specific watches
  query('ids')
    .optional()
    .isString()
    .matches(/^[0-9a-fA-F]{24}(,[0-9a-fA-F]{24}){0,49}$/)
    .withMessage('ids must be a comma separated list of ids'),
];

// ---------- orders ----------
// The cart lines: [{ productId, qty, options: { Case, Strap } }]
const cartItemRules = [
  body('items').isArray({ min: 1, max: 30 }).withMessage('Your cart is empty'),
  body('items.*.productId').isMongoId().withMessage('A product in your cart is invalid'),
  body('items.*.qty').isInt({ min: 1, max: 10 }).withMessage('Quantity must be between 1 and 10').toInt(),
  body('items.*.options').isObject().withMessage('Choose a Case and a Strap'),
  body('items.*.options.Case')
    .isString()
    .customSanitizer(cleanText)
    .isLength({ min: 1, max: 20 })
    .withMessage('Choose a Case'),
  body('items.*.options.Strap')
    .isString()
    .customSanitizer(cleanText)
    .isLength({ min: 1, max: 20 })
    .withMessage('Choose a Strap'),
  body('couponCode')
    .optional({ values: 'falsy' })
    .isString()
    .customSanitizer(cleanText)
    .isLength({ max: 30 })
    .withMessage('Coupon code is too long'),
];

const quoteRules = cartItemRules;

const placeOrderRules = [
  ...cartItemRules,
  body('customer').isObject().withMessage('Name and address are required'),
  body('customer.name')
    .isString()
    .customSanitizer(cleanText)
    .isLength({ min: 2, max: 60 })
    .withMessage('Name must be 2-60 characters'),
  body('customer.address')
    .isString()
    .customSanitizer(cleanText)
    .isLength({ min: 10, max: 300 })
    .withMessage('Address must be 10-300 characters'),
  body('customer.phone')
    .optional({ values: 'falsy' })
    .isString()
    .customSanitizer(cleanText)
    .matches(/^[0-9+\-\s]{7,15}$/)
    .withMessage('Phone number looks wrong'),
  body('saveAddress').optional().isBoolean().toBoolean(),
];

const statusRules = [
  body('status')
    .isIn(Order.STATUSES)
    .withMessage('Status must be one of: ' + Order.STATUSES.join(', ')),
];

// ---------- reviews ----------
const reviewRules = [
  body('rating').isInt({ min: 1, max: 5 }).withMessage('Rating must be 1 to 5 stars').toInt(),
  text('comment', 'Comment', 3, 500),
];

// ---------- coupons (admin) ----------
const couponRules = [
  body('code')
    .isString()
    .customSanitizer(cleanText)
    .toUpperCase()
    .matches(/^[A-Z0-9]{3,20}$/)
    .withMessage('Code must be 3-20 letters or numbers'),
  body('type').isIn(['percent', 'flat']).withMessage('Type must be percent or flat'),
  body('value').isFloat({ min: 1, max: 1000000 }).withMessage('Value must be a positive number').toFloat(),
  body('minOrder')
    .optional({ values: 'falsy' })
    .isFloat({ min: 0 })
    .withMessage('Minimum order must be a number')
    .toFloat(),
  body('usageLimit')
    .optional({ values: 'falsy' })
    .isInt({ min: 0 })
    .withMessage('Usage limit must be a whole number')
    .toInt(),
  body('expiresAt').optional({ values: 'falsy' }).isISO8601().withMessage('Expiry must be a date').toDate(),
  body('active').optional().isBoolean().toBoolean(),
];

module.exports = {
  idParam,
  signupRules,
  loginRules,
  profileRules,
  productRules,
  stockRules,
  productQueryRules,
  quoteRules,
  placeOrderRules,
  statusRules,
  reviewRules,
  couponRules,
};

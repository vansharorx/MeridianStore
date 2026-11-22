// models/Coupon.js - a discount code such as MERIDIAN10.
const { defineModel } = require('../db');

module.exports = defineModel('coupons', {
  fields: {
    code: { type: 'string', required: true, uppercase: true, trim: true, label: 'Code' },
    type: { type: 'string', enum: ['percent', 'flat'], required: true, label: 'Type' }, // 10% off or Rs. 500 off
    value: { type: 'number', required: true, min: 1, label: 'Value' },
    minOrder: { type: 'number', default: 0 }, // smallest cart total that can use it
    expiresAt: { type: 'date', default: null }, // null = never expires
    usageLimit: { type: 'number', default: 0 }, // 0 = unlimited
    usedCount: { type: 'number', default: 0 },
    active: { type: 'boolean', default: true },
    createdAt: { type: 'date', default: () => new Date() },
  },
  unique: ['code'],
});

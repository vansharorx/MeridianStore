
const { defineModel } = require('../db');

module.exports = defineModel('coupons', {
  fields: {
    code: { type: 'string', required: true, uppercase: true, trim: true, label: 'Code' },
    type: { type: 'string', enum: ['percent', 'flat'], required: true, label: 'Type' },
    value: { type: 'number', required: true, min: 1, label: 'Value' },
    minOrder: { type: 'number', default: 0 },
    expiresAt: { type: 'date', default: null },
    usageLimit: { type: 'number', default: 0 },
    usedCount: { type: 'number', default: 0 },
    active: { type: 'boolean', default: true },
    createdAt: { type: 'date', default: () => new Date() },
  },
  unique: ['code'],
});

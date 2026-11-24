

const { defineModel } = require('../db');

const STATUSES = ['Placed', 'Packed', 'Shipped', 'Delivered'];

const item = {
  type: 'object',
  fields: {
    product: { type: 'id' },
    name: { type: 'string' },
    options: { type: 'object', fields: { Case: { type: 'string' }, Strap: { type: 'string' } } },
    qty: { type: 'number' },
    price: { type: 'number' },
  },
};

module.exports = defineModel('orders', {
  fields: {
    orderNumber: { type: 'string', required: true },
    user: { type: 'id', required: true },
    customer: {
      type: 'object',
      fields: { name: { type: 'string' }, address: { type: 'string' }, phone: { type: 'string' } },
    },
    items: { type: 'array', of: item },
    subtotal: { type: 'number' },
    discount: { type: 'number', default: 0 },
    couponCode: { type: 'string', default: '' },
    shipping: { type: 'number', default: 0 },
    total: { type: 'number' },
    status: { type: 'string', enum: STATUSES, default: 'Placed' },
    statusHistory: {
      type: 'array',
      of: { type: 'object', fields: { status: { type: 'string' }, at: { type: 'date', default: () => new Date() } } },
    },
    createdAt: { type: 'date', default: () => new Date() },
  },
  unique: ['orderNumber'],
  statics: { STATUSES },
});

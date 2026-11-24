

const { defineModel } = require('../db');

const STYLES = ['chrono', 'diver', 'field', 'moon', 'dress', 'pilot'];
const HEX = /^#[0-9a-fA-F]{6}$/;


const option = {
  type: 'object',
  fields: {
    name: { type: 'string', required: true, trim: true, maxlength: 20, label: 'Option name' },
    color: { type: 'string', required: true, match: HEX, label: 'Option color' },
    extra: { type: 'number', default: 0 },
  },
};
const group = (label) => ({
  type: 'array',
  of: option,
  nonEmpty: true,
  label,
  message: 'Add at least one ' + label + ' option',
});

module.exports = defineModel('products', {
  fields: {
    name: { type: 'string', required: true, trim: true, minlength: 2, maxlength: 80, label: 'Name' },
    category: { type: 'string', required: true, trim: true, maxlength: 30, label: 'Category' },
    price: { type: 'number', required: true, min: 1, label: 'Price' },
    compareAt: { type: 'number', default: 0 },
    stock: { type: 'number', required: true, min: 0, default: 0, label: 'Stock' },
    description: { type: 'string', default: '', maxlength: 600, label: 'Description' },
    style: { type: 'string', enum: STYLES, default: 'dress', label: 'Style' },
    dial: { type: 'string', default: '#1c2541', match: HEX, label: 'Dial color' },
    badge: { type: 'string', default: '', maxlength: 12, label: 'Badge' },
    options: { type: 'object', fields: { Case: group('Case'), Strap: group('Strap') } },

    ratingAvg: { type: 'number', default: 0 },
    ratingCount: { type: 'number', default: 0 },
    createdAt: { type: 'date', default: () => new Date() },
  },
  statics: { STYLES },
});

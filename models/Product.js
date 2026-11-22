// models/Product.js - a watch. "style" and the colors decide how the SVG watch is drawn,
// so a watch added from the admin panel looks right without any extra code.
const { defineModel } = require('../db');

const STYLES = ['chrono', 'diver', 'field', 'moon', 'dress', 'pilot'];
const HEX = /^#[0-9a-fA-F]{6}$/;

// One choice inside an option group, e.g. { name: 'Gold', color: '#e5b800', extra: 800 }
const option = {
  type: 'object',
  fields: {
    name: { type: 'string', required: true, trim: true, maxlength: 20, label: 'Option name' },
    color: { type: 'string', required: true, match: HEX, label: 'Option color' },
    extra: { type: 'number', default: 0 }, // price added (or removed) when chosen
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
    compareAt: { type: 'number', default: 0 }, // old price shown crossed out
    stock: { type: 'number', required: true, min: 0, default: 0, label: 'Stock' },
    description: { type: 'string', default: '', maxlength: 600, label: 'Description' },
    style: { type: 'string', enum: STYLES, default: 'dress', label: 'Style' },
    dial: { type: 'string', default: '#1c2541', match: HEX, label: 'Dial color' },
    badge: { type: 'string', default: '', maxlength: 12, label: 'Badge' },
    options: { type: 'object', fields: { Case: group('Case'), Strap: group('Strap') } },
    // Filled in by the review controller every time a review is added or removed
    ratingAvg: { type: 'number', default: 0 },
    ratingCount: { type: 'number', default: 0 },
    createdAt: { type: 'date', default: () => new Date() },
  },
  statics: { STYLES },
});

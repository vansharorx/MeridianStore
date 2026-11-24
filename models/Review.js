
const { defineModel } = require('../db');

module.exports = defineModel('reviews', {
  fields: {
    user: { type: 'id', required: true },
    product: { type: 'id', required: true },
    userName: { type: 'string', required: true },
    rating: { type: 'number', required: true, min: 1, max: 5, label: 'Rating' },
    comment: { type: 'string', required: true, trim: true, minlength: 3, maxlength: 500, label: 'Comment' },
    createdAt: { type: 'date', default: () => new Date() },
  },



  prepare(review) {
    review.reviewKey = review.user + ':' + review.product;
  },
  unique: ['reviewKey'],
  hidden: ['reviewKey'],
});

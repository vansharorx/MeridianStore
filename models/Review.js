// models/Review.js - a 1-5 star rating with a comment. One review per user per watch.
const { defineModel } = require('../db');

module.exports = defineModel('reviews', {
  fields: {
    user: { type: 'id', required: true },
    product: { type: 'id', required: true },
    userName: { type: 'string', required: true }, // copied from the user so we can show it quickly
    rating: { type: 'number', required: true, min: 1, max: 5, label: 'Rating' },
    comment: { type: 'string', required: true, trim: true, minlength: 3, maxlength: 500, label: 'Comment' },
    createdAt: { type: 'date', default: () => new Date() },
  },
  // NeDB can only put a unique index on ONE field, so we store "userId:productId" in a hidden
  // field and make THAT unique. The database itself then refuses a second review from the
  // same user for the same watch.
  prepare(review) {
    review.reviewKey = review.user + ':' + review.product;
  },
  unique: ['reviewKey'],
  hidden: ['reviewKey'],
});


const bcrypt = require('bcryptjs');
const { defineModel } = require('../db');

module.exports = defineModel('users', {
  fields: {
    name: { type: 'string', required: true, trim: true, minlength: 2, maxlength: 60, label: 'Name' },
    email: { type: 'string', required: true, trim: true, lowercase: true, label: 'Email' },
    password: { type: 'string', required: true, label: 'Password' },
    role: { type: 'string', enum: ['user', 'admin'], default: 'user' },
    address: { type: 'string', default: '', maxlength: 300, label: 'Address' },
    createdAt: { type: 'date', default: () => new Date() },
  },
  unique: ['email'],
  hidden: ['password'],

  async beforeCreate(user) {
    user.password = await bcrypt.hash(user.password, 10);
  },
  statics: {

    comparePassword: (user, plain) => bcrypt.compare(plain, user.password),
  },
});

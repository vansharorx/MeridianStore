// models/User.js - a customer or an admin. Passwords are stored as bcrypt hashes only.
const bcrypt = require('bcryptjs');
const { defineModel } = require('../db');

module.exports = defineModel('users', {
  fields: {
    name: { type: 'string', required: true, trim: true, minlength: 2, maxlength: 60, label: 'Name' },
    email: { type: 'string', required: true, trim: true, lowercase: true, label: 'Email' },
    password: { type: 'string', required: true, label: 'Password' },
    role: { type: 'string', enum: ['user', 'admin'], default: 'user' },
    address: { type: 'string', default: '', maxlength: 300, label: 'Address' }, // saved delivery address for checkout
    createdAt: { type: 'date', default: () => new Date() },
  },
  unique: ['email'], // two accounts can never share an email
  hidden: ['password'], // the hash is never sent to the browser (toJSON removes it)
  // Before a NEW user is saved: replace the plain password with its bcrypt hash
  async beforeCreate(user) {
    user.password = await bcrypt.hash(user.password, 10);
  },
  statics: {
    // Used at login: compares the typed password with the stored hash
    comparePassword: (user, plain) => bcrypt.compare(plain, user.password),
  },
});

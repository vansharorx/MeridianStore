// config/env.js - reads the .env file once and exports every setting in one place.
// Other files do require('../config/env') instead of touching process.env directly.
require('dotenv').config({ quiet: true });
const path = require('path');

const isProduction = process.env.NODE_ENV === 'production';

// In production a missing secret is dangerous, so we stop the server instead of using a default.
if (isProduction && !process.env.JWT_SECRET) {
  throw new Error('JWT_SECRET is missing. Set it in the .env file.');
}

module.exports = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  PORT: Number(process.env.PORT) || 3000,
  // Folder where the database files live. Use DB_DIR=:memory: for a throw-away database.
  DB_DIR: process.env.DB_DIR
    ? process.env.DB_DIR === ':memory:'
      ? ':memory:'
      : path.resolve(process.env.DB_DIR)
    : path.join(__dirname, '..', 'storage'),
  JWT_SECRET: process.env.JWT_SECRET || 'dev_only_secret_change_me',
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '7d',
  // Delivery rule (the SERVER decides the delivery charge, never the browser)
  FREE_DELIVERY_ABOVE: Number(process.env.FREE_DELIVERY_ABOVE) || 5000,
  SHIPPING_FEE: Number(process.env.SHIPPING_FEE) || 199,
};

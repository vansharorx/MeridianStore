require('dotenv').config({ quiet: true });
const path = require('path');

const isProduction = process.env.NODE_ENV === 'production';

if (isProduction && !process.env.JWT_SECRET) {
  throw new Error('JWT_SECRET is missing. Set it in the .env file.');
}

module.exports = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  PORT: Number(process.env.PORT) || 3000,
  DB_DIR: process.env.DB_DIR
    ? process.env.DB_DIR === ':memory:'
      ? ':memory:'
      : path.resolve(process.env.DB_DIR)
    : process.env.VERCEL
      ? '/tmp/storage'
      : path.join(__dirname, '..', 'storage'),
  JWT_SECRET: process.env.JWT_SECRET || 'cha_rijdi_ni_kalhi_vich_rijdea_dode_thok_ke_shkini_lava_khade_kara_bode',
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '7d',
  FREE_DELIVERY_ABOVE: Number(process.env.FREE_DELIVERY_ABOVE) || 5000,
  SHIPPING_FEE: Number(process.env.SHIPPING_FEE) || 199,
};

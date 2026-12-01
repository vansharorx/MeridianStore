const connectDB = require('./db');
const Product = require('../models/Product');
const User = require('../models/User');

let initPromise = null;

/**
 * Connects to the database once and seeds demo data on an empty database unless AUTO_SEED=false.
 */
async function init() {
  if (!initPromise) {
    initPromise = (async () => {
      await connectDB();
      if (process.env.AUTO_SEED !== 'false') {
        if ((await Product.count()) === 0 && (await User.count()) === 0) {
          await require('../seed/seed')();
          console.log('First run: demo data loaded (admin@meridian.com / Admin@123)');
        }
      }
    })().catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  return initPromise;
}

module.exports = init;

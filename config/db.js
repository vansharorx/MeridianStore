const { connect } = require('../db');
const { DB_DIR } = require('./env');

require('../models/User');
require('../models/Product');
require('../models/Order');
require('../models/Review');
require('../models/Coupon');

async function connectDB(dir) {
  await connect(dir || DB_DIR);
  console.log(
    'Database ready (' + ((dir || DB_DIR) === ':memory:' ? 'in memory' : 'files in ' + (dir || DB_DIR)) + ')'
  );
}

module.exports = connectDB;

// config/db.js - opens the embedded NeDB database (one file per collection in the storage folder).
// There is no database server to install or start: the files are created automatically.
const { connect } = require('../db');
const { DB_DIR } = require('./env');

// Every model must be loaded BEFORE connect(), so that its collection gets opened.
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

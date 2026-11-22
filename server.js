// server.js - opens the database, loads the demo data on the very first run, then starts listening.
const app = require('./app');
const connectDB = require('./config/db');
const { PORT } = require('./config/env');

async function start() {
  try {
    await connectDB();
  } catch (err) {
    console.error('Could not open the database:', err.message);
    console.error('Check that the "storage" folder is writable (or set DB_DIR in .env).');
    process.exit(1);
  }

  // First run: the database is empty, so load the demo data (set AUTO_SEED=false to switch this off)
  if (process.env.AUTO_SEED !== 'false') {
    const Product = require('./models/Product');
    const User = require('./models/User');
    if ((await Product.count()) === 0 && (await User.count()) === 0) {
      await require('./seed/seed')();
      console.log('First run: demo data loaded (admin@meridian.com / Admin@123)');
    }
  }

  const server = app.listen(PORT, () => console.log('Meridian store running at http://localhost:' + PORT));
  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') console.error('Port ' + PORT + ' is busy. Try: PORT=4000 npm start');
    else console.error(err);
    process.exit(1);
  });
}

start();

const app = require('./app');
const init = require('./config/init');
const { PORT } = require('./config/env');

async function start() {
  try {
    await init();
  } catch (err) {
    console.error('Could not open the database:', err.message);
    console.error('Check that the "storage" folder is writable (or set DB_DIR in .env).');
    process.exit(1);
  }

  const server = app.listen(PORT, () => console.log('Meridian store running at http://localhost:' + PORT));
  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') console.error('Port ' + PORT + ' is busy. Try: PORT=4000 npm start');
    else console.error(err);
    process.exit(1);
  });
}

start();

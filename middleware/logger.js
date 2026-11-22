// middleware/logger.js - Morgan request logging.
// 1) short colored lines in the terminal   2) full "combined" lines saved in logs/access.log
const fs = require('fs');
const path = require('path');
const morgan = require('morgan');

const logDir = path.join(__dirname, '..', 'logs');
fs.mkdirSync(logDir, { recursive: true });
const fileStream = fs.createWriteStream(path.join(logDir, 'access.log'), { flags: 'a' });

const quiet = process.env.NODE_ENV === 'test'; // keep the test output clean

module.exports = [morgan('dev', { skip: () => quiet }), morgan('combined', { stream: fileStream })];

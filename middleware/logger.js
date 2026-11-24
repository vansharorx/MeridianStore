

const fs = require('fs');
const path = require('path');
const morgan = require('morgan');

const logDir = path.join(__dirname, '..', 'logs');
fs.mkdirSync(logDir, { recursive: true });
const fileStream = fs.createWriteStream(path.join(logDir, 'access.log'), { flags: 'a' });

const quiet = process.env.NODE_ENV === 'test';

module.exports = [morgan('dev', { skip: () => quiet }), morgan('combined', { stream: fileStream })];

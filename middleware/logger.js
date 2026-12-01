const fs = require('fs');
const path = require('path');
const morgan = require('morgan');

const quiet = process.env.NODE_ENV === 'test';
const middlewares = [morgan(process.env.VERCEL ? 'combined' : 'dev', { skip: () => quiet })];

if (!process.env.VERCEL) {
  const logDir = path.join(__dirname, '..', 'logs');
  fs.mkdirSync(logDir, { recursive: true });
  const fileStream = fs.createWriteStream(path.join(logDir, 'access.log'), { flags: 'a' });
  middlewares.push(morgan('combined', { stream: fileStream }));
}

module.exports = middlewares;



const { NODE_ENV } = require('../config/env');


function notFound(req, res, next) {
  const error = new Error('Route not found: ' + req.method + ' ' + req.originalUrl);
  error.status = 404;
  next(error);
}

function errorHandler(err, req, res, next) {
  let status = err.status || 500;
  let message = err.message;

  if (err.name === 'ValidationError') {

    status = 400;
    message = Object.values(err.errors)
      .map((e) => e.message)
      .join(', ');
  } else if (err.code === 11000) {
    status = 409;
    message = 'That value already exists';
  } else if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
    status = 401;
    message = 'Your session is invalid or expired. Please log in again.';
  } else if (err.type === 'entity.parse.failed') {
    status = 400;
    message = 'Invalid JSON in request body';
  } else if (err.type === 'entity.too.large') {
    status = 413;
    message = 'Request body is too large';
  }

  if (status >= 500) {
    console.error(err);
    if (NODE_ENV === 'production') message = 'Something went wrong on the server';
  }

  res.status(status).json({ error: message });
}

module.exports = { notFound, errorHandler };

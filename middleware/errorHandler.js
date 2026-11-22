// middleware/errorHandler.js - ONE place that turns every error into a JSON response
// with the right status code. Express knows it is an error handler because it has 4 arguments.
const { NODE_ENV } = require('../config/env');

// Unknown /api route -> 404
function notFound(req, res, next) {
  const error = new Error('Route not found: ' + req.method + ' ' + req.originalUrl);
  error.status = 404;
  next(error);
}

function errorHandler(err, req, res, next) {
  let status = err.status || 500;
  let message = err.message;

  if (err.name === 'ValidationError') {
    // the model's schema validation failed (see db/index.js)
    status = 400;
    message = Object.values(err.errors)
      .map((e) => e.message)
      .join(', ');
  } else if (err.code === 11000) {
    status = 409; // duplicate key (email already used, order number, review...)
    message = 'That value already exists';
  } else if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
    status = 401;
    message = 'Your session is invalid or expired. Please log in again.';
  } else if (err.type === 'entity.parse.failed') {
    status = 400; // body-parser could not read the JSON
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

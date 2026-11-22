// middleware/auth.js - JWT authentication + role-based access.
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { JWT_SECRET } = require('../config/env');

// protect: the request must carry "Authorization: Bearer <token>".
// If the token is good, the logged-in user is attached as req.user.
const protect = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token) throw new AppError(401, 'Please log in first');

  // jwt.verify throws if the token is fake or expired (the error middleware turns that into 401)
  const payload = jwt.verify(token, JWT_SECRET);
  const user = await User.findById(payload.id);
  if (!user) throw new AppError(401, 'This account no longer exists');

  req.user = user;
  next();
});

// restrictTo('admin'): used AFTER protect. A normal user gets 403 Forbidden.
const restrictTo =
  (...roles) =>
  (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return next(new AppError(403, 'You do not have permission to do this'));
    }
    next();
  };

module.exports = { protect, restrictTo };

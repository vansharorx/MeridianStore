// controllers/authController.js - signup, login, profile.
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { JWT_SECRET, JWT_EXPIRES_IN } = require('../config/env');

// The token contains the user id and role, signed with our secret
function makeToken(user) {
  return jwt.sign({ id: user._id, role: user.role }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
}

// POST /api/auth/signup
exports.signup = asyncHandler(async (req, res) => {
  const { name, email, password, address } = req.body;
  if (await User.findOne({ email })) throw new AppError(409, 'An account with this email already exists');

  // role is NOT read from the request: everybody who signs up is a normal "user"
  const user = await User.create({ name, email, password, address: address || '' });
  res.status(201).json({ token: makeToken(user), user });
});

// POST /api/auth/login
exports.login = asyncHandler(async (req, res) => {
  const user = await User.findOne({ email: req.body.email });
  // same message for "no such user" and "wrong password" so attackers learn nothing
  if (!user || !(await User.comparePassword(user, req.body.password))) {
    throw new AppError(401, 'Invalid email or password');
  }
  res.json({ token: makeToken(user), user });
});

// POST /api/auth/logout - JWT is stateless, so the browser just deletes its token.
// The route exists so the frontend has one clear place to call.
exports.logout = (req, res) => res.json({ message: 'Logged out' });

// GET /api/auth/me
exports.me = (req, res) => res.json({ user: req.user });

// PUT /api/auth/me - change saved name and address
exports.updateMe = asyncHandler(async (req, res) => {
  const user = await User.findByIdAndUpdate(req.user._id, { name: req.body.name, address: req.body.address || '' });
  res.json({ user });
});

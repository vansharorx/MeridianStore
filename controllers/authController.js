
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { JWT_SECRET, JWT_EXPIRES_IN } = require('../config/env');


function makeToken(user) {
  return jwt.sign({ id: user._id, role: user.role }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
}


exports.signup = asyncHandler(async (req, res) => {
  const { name, email, password, address } = req.body;
  if (await User.findOne({ email })) throw new AppError(409, 'An account with this email already exists');


  const user = await User.create({ name, email, password, address: address || '' });
  res.status(201).json({ token: makeToken(user), user });
});


exports.login = asyncHandler(async (req, res) => {
  const user = await User.findOne({ email: req.body.email });

  if (!user || !(await User.comparePassword(user, req.body.password))) {
    throw new AppError(401, 'Invalid email or password');
  }
  res.json({ token: makeToken(user), user });
});



exports.logout = (req, res) => res.json({ message: 'Logged out' });


exports.me = (req, res) => res.json({ user: req.user });


exports.updateMe = asyncHandler(async (req, res) => {
  const user = await User.findByIdAndUpdate(req.user._id, { name: req.body.name, address: req.body.address || '' });
  res.json({ user });
});

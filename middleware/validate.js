// middleware/validate.js - runs after the express-validator rules.
// If any rule failed it stops the request with a 400 and a list of field errors.
const { validationResult } = require('express-validator');

module.exports = (req, res, next) => {
  const result = validationResult(req);
  if (result.isEmpty()) return next();

  const details = result.array().map((e) => ({ field: e.path, message: e.msg }));
  // "error" is the message the frontend shows, "details" tells it which field is wrong
  res.status(400).json({ error: details[0].message, details });
};

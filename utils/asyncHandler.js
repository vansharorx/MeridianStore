// utils/asyncHandler.js - wraps an async controller so that any error it throws
// is passed to next(), which sends it to our central error middleware.
// Without this we would need try/catch in every controller.
module.exports = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

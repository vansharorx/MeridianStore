// utils/AppError.js - an Error that also carries an HTTP status code (400, 404, 409 ...).
// Controllers do: throw new AppError(404, 'Watch not found') and the error middleware sends it.
class AppError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

module.exports = AppError;

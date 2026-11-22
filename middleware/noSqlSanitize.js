// middleware/noSqlSanitize.js - blocks NoSQL injection.
// An attacker could send { "email": { "$ne": "" } } to trick a MongoDB-style query (NeDB uses the same operators).
// We delete every key that starts with "$" or contains "." from body, query and params.
function clean(value) {
  if (Array.isArray(value)) {
    value.forEach(clean);
  } else if (value && typeof value === 'object') {
    for (const key of Object.keys(value)) {
      if (key.startsWith('$') || key.includes('.')) {
        delete value[key];
      } else {
        clean(value[key]);
      }
    }
  }
}

module.exports = (req, res, next) => {
  clean(req.body);
  clean(req.query);
  clean(req.params);
  next();
};

const app = require('../app');
const init = require('../config/init');

module.exports = async (req, res) => {
  await init();
  return app(req, res);
};

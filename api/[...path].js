'use strict';
const app = require('../server');
// Vercel passes the original pathname for a catch-all function. Preserve query filters.
module.exports = function handler(req, res) {
  return app(req, res);
};

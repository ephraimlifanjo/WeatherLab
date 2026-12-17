'use strict';
const app = require('../server');
module.exports = function handler(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const route =
    url.searchParams.get('__p05route') ||
    (typeof req.query?.__p05route === 'string' ? req.query.__p05route : null);
  if (route) {
    if (!/^[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*$/.test(route)) {
      res.statusCode = 400;
      res.setHeader('Content-Type', 'application/json');
      return res.end(JSON.stringify({ error: 'Invalid API path' }));
    }
    url.pathname = '/api/' + route;
    url.searchParams.delete('__p05route');
    req.url = url.pathname + url.search;
    if (req.query) delete req.query.__p05route;
  }
  return app(req, res);
};

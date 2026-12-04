'use strict';

function validate(schemas) {
  return (req, res, next) => {
    try {
      for (const [key, schema] of Object.entries(schemas)) {
        req[key] = schema.parse(req[key]);
      }
      next();
    } catch (err) { next(err); }
  };
}

function asyncHandler(fn) {
  return (req, res, next) => Promise.resolve().then(() => fn(req, res)).catch(next);
}

function apiError(status, code, message) {
  return Object.assign(new Error(message), { status, code });
}

module.exports = { validate, asyncHandler, apiError };

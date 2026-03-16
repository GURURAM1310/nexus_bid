const rateLimit = require('express-rate-limit');

const bidLimiter = rateLimit({
  windowMs: 1000,
  max: 5,
  message: { error: 'Too many bids. Please wait a moment.' },
  standardHeaders: true,
  legacyHeaders: false,
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: { error: 'Too many login attempts. Please try again later.' },
  standardHeaders: true,
  legacyHeaders: false,
});

const generalLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 100,
  message: { error: 'Too many requests. Please slow down.' },
  standardHeaders: true,
  legacyHeaders: false,
});

module.exports = { bidLimiter, authLimiter, generalLimiter };

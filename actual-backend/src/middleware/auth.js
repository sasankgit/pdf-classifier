const crypto = require('crypto');

// In-memory session store: token -> expiry. Simple and enough since the
// requirement is just "lasts the whole browser session" (frontend keeps the
// token in sessionStorage, which clears when the tab closes).
const sessions = new Map();
const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // generous upper bound (12h)

function verifyPassword(password) {
  return password === process.env.DASHBOARD_PASSWORD;
}

function createSession() {
  const token = crypto.randomBytes(32).toString('hex');
  sessions.set(token, Date.now() + SESSION_TTL_MS);
  return token;
}

function requireSession(req, res, next) {
  const token = req.headers['x-dashboard-session'];
  const expiry = token && sessions.get(token);
  if (!expiry || expiry < Date.now()) {
    return res.status(401).json({ error: 'Dashboard password required' });
  }
  next();
}

module.exports = { verifyPassword, createSession, requireSession };

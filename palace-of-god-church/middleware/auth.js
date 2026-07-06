const jwt = require('jsonwebtoken');

// Any signed-in staff member (any role) may pass
function requireAdmin(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Missing admin token' });
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    if (!payload.role) throw new Error('not staff');
    req.admin = payload;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired session, please log in again' });
  }
}

// Restrict to specific staff roles, e.g. requireRole('super_admin', 'media')
// Must be used after requireAdmin.
function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.admin || !roles.includes(req.admin.role)) {
      return res.status(403).json({ error: 'Your account does not have access to this section' });
    }
    next();
  };
}

module.exports = { requireAdmin, requireRole };

const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('../db/pool');
const { requireAdmin, requireRole } = require('../middleware/auth');

const router = express.Router();

const VALID_ROLES = ['super_admin', 'media', 'publication'];

function toPublicUser(row) {
  return { id: row.id, email: row.email, role: row.role, created_at: row.created_at };
}

// POST /api/admin/login — checks against the admin_users table
router.post('/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ error: 'Email and password are required' });

  const { rows } = await pool.query('SELECT * FROM admin_users WHERE email = $1', [email]);
  if (!rows.length) return res.status(401).json({ error: 'Invalid credentials' });

  const user = rows[0];
  const ok = await bcrypt.compare(password, user.password_hash);
  if (!ok) return res.status(401).json({ error: 'Invalid credentials' });

  const token = jwt.sign({ sub: user.id, email: user.email, role: user.role }, process.env.JWT_SECRET, { expiresIn: '12h' });
  res.json({ token, role: user.role, email: user.email });
});

// GET /api/admin/users — super_admin only, list staff accounts
router.get('/users', requireAdmin, requireRole('super_admin'), async (req, res) => {
  const { rows } = await pool.query('SELECT * FROM admin_users ORDER BY created_at ASC');
  res.json(rows.map(toPublicUser));
});

// POST /api/admin/users — super_admin only, create a staff account
router.post('/users', requireAdmin, requireRole('super_admin'), async (req, res) => {
  const { email, password, role } = req.body;
  if (!email || !password || !role) return res.status(400).json({ error: 'email, password, and role are required' });
  if (!VALID_ROLES.includes(role)) return res.status(400).json({ error: 'Invalid role' });
  if (password.length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters' });

  try {
    const hash = await bcrypt.hash(password, 10);
    const { rows } = await pool.query(
      'INSERT INTO admin_users (email, password_hash, role) VALUES ($1,$2,$3) RETURNING *',
      [email, hash, role]
    );
    res.status(201).json(toPublicUser(rows[0]));
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ error: 'An account with that email already exists' });
    console.error(err);
    res.status(500).json({ error: 'Failed to create staff account' });
  }
});

// DELETE /api/admin/users/:id — super_admin only
router.delete('/users/:id', requireAdmin, requireRole('super_admin'), async (req, res) => {
  if (String(req.admin.sub) === String(req.params.id)) {
    return res.status(400).json({ error: 'You cannot delete your own account while logged in as it' });
  }
  const { rows: targetRows } = await pool.query('SELECT * FROM admin_users WHERE id = $1', [req.params.id]);
  if (!targetRows.length) return res.status(404).json({ error: 'Staff account not found' });

  if (targetRows[0].role === 'super_admin') {
    const { rows: superAdmins } = await pool.query("SELECT COUNT(*)::int AS c FROM admin_users WHERE role = 'super_admin'");
    if (superAdmins[0].c <= 1) return res.status(400).json({ error: 'Cannot delete the last remaining super admin' });
  }

  await pool.query('DELETE FROM admin_users WHERE id = $1', [req.params.id]);
  res.json({ ok: true });
});

module.exports = router;

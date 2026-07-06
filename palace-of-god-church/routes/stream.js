const express = require('express');
const pool = require('../db/pool');
const { requireAdmin, requireRole } = require('../middleware/auth');

const router = express.Router();

router.get('/', async (req, res) => {
  const { rows } = await pool.query('SELECT * FROM stream_state WHERE id = 1');
  const s = rows[0];
  res.json({ isLive: s.is_live, title: s.title, url: s.url, desc: s.description });
});

router.put('/', requireAdmin, requireRole('super_admin','media'), async (req, res) => {
  const { isLive, title, url, desc } = req.body;
  const { rows } = await pool.query(
    `UPDATE stream_state SET is_live=$1, title=$2, url=$3, description=$4, updated_at=now() WHERE id=1 RETURNING *`,
    [!!isLive, title || '', url || '', desc || '']
  );
  const s = rows[0];
  res.json({ isLive: s.is_live, title: s.title, url: s.url, desc: s.description });
});

module.exports = router;

const express = require('express');
const pool = require('../db/pool');
const { requireAdmin, requireRole } = require('../middleware/auth');

const router = express.Router();

/* Accepts a raw YouTube video ID, or a full YouTube URL, and returns the ID */
function extractYoutubeId(input) {
  if (!input) return '';
  const trimmed = input.trim();
  const patterns = [
    /(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([\w-]{11})/,
  ];
  for (const re of patterns) {
    const m = trimmed.match(re);
    if (m) return m[1];
  }
  return trimmed; // assume it's already a bare video ID
}

function toPublic(row) {
  return { id: row.youtube_id, dbId: row.id, title: row.title, speaker: row.speaker, date: row.sermon_date, series: row.series };
}

// GET /api/sermons — public
router.get('/', async (req, res) => {
  const { rows } = await pool.query('SELECT * FROM sermons ORDER BY id DESC');
  res.json(rows.map(toPublic));
});

// POST /api/sermons — admin, add new sermon
router.post('/', requireAdmin, requireRole('super_admin','media'), async (req, res) => {
  const { youtubeId, title, speaker, date, series } = req.body;
  const videoId = extractYoutubeId(youtubeId);
  if (!videoId || !title) return res.status(400).json({ error: 'YouTube video and title are required' });

  const { rows } = await pool.query(
    `INSERT INTO sermons (youtube_id, title, speaker, sermon_date, series) VALUES ($1,$2,$3,$4,$5) RETURNING *`,
    [videoId, title, speaker || 'Apostle Michael Akpor', date || '', series || '']
  );
  res.status(201).json(toPublic(rows[0]));
});

// PUT /api/sermons/:id — admin, edit sermon
router.put('/:id', requireAdmin, requireRole('super_admin','media'), async (req, res) => {
  const { rows: existingRows } = await pool.query('SELECT * FROM sermons WHERE id = $1', [req.params.id]);
  if (!existingRows.length) return res.status(404).json({ error: 'Sermon not found' });
  const existing = existingRows[0];

  const { youtubeId, title, speaker, date, series } = req.body;
  const videoId = youtubeId ? extractYoutubeId(youtubeId) : existing.youtube_id;

  const { rows } = await pool.query(
    `UPDATE sermons SET youtube_id=$1, title=$2, speaker=$3, sermon_date=$4, series=$5 WHERE id=$6 RETURNING *`,
    [videoId, title ?? existing.title, speaker ?? existing.speaker, date ?? existing.sermon_date, series ?? existing.series, req.params.id]
  );
  res.json(toPublic(rows[0]));
});

// DELETE /api/sermons/:id — admin
router.delete('/:id', requireAdmin, requireRole('super_admin','media'), async (req, res) => {
  const { rows } = await pool.query('DELETE FROM sermons WHERE id = $1 RETURNING *', [req.params.id]);
  if (!rows.length) return res.status(404).json({ error: 'Sermon not found' });
  res.json({ ok: true });
});

module.exports = router;

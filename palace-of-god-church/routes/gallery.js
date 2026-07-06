const express = require('express');
const fs = require('fs');
const path = require('path');
const pool = require('../db/pool');
const { requireAdmin, requireRole } = require('../middleware/auth');
const { uploadGallery } = require('../middleware/upload');

const router = express.Router();

function toPublic(row) {
  return {
    id: row.id,
    dataUrl: `/uploads/gallery/${path.basename(row.image_path)}`,
    caption: row.caption,
    uploaded: row.uploaded_at
  };
}

// GET /api/gallery — public, used by gallery.html and admin panel
router.get('/', async (req, res) => {
  const { rows } = await pool.query('SELECT * FROM gallery_images ORDER BY uploaded_at DESC');
  res.json(rows.map(toPublic));
});

// POST /api/gallery — admin, upload one or more images at once
router.post('/', requireAdmin, requireRole('super_admin','media'), uploadGallery.array('images', 20), async (req, res) => {
  if (!req.files?.length) return res.status(400).json({ error: 'No images received' });
  const inserted = [];
  for (const file of req.files) {
    const caption = file.originalname.replace(/\.[^/.]+$/, '');
    const { rows } = await pool.query(
      'INSERT INTO gallery_images (image_path, caption) VALUES ($1,$2) RETURNING *',
      [file.filename, caption]
    );
    inserted.push(toPublic(rows[0]));
  }
  res.status(201).json(inserted);
});

// DELETE /api/gallery/:id — admin
router.delete('/:id', requireAdmin, requireRole('super_admin','media'), async (req, res) => {
  const { rows } = await pool.query('SELECT * FROM gallery_images WHERE id = $1', [req.params.id]);
  if (!rows.length) return res.status(404).json({ error: 'Image not found' });
  const p = path.join(__dirname, '..', 'uploads', 'gallery', path.basename(rows[0].image_path));
  fs.unlink(p, () => {});
  await pool.query('DELETE FROM gallery_images WHERE id = $1', [req.params.id]);
  res.json({ ok: true });
});

module.exports = router;

const express = require('express');
const path = require('path');
const fs = require('fs');
const pool = require('../db/pool');

const router = express.Router();

// GET /api/download/:token — public but token-gated; streams the purchased book file
router.get('/:token', async (req, res) => {
  const { rows } = await pool.query(
    `SELECT oi.*, b.book_file_path, b.book_file_name, o.status
     FROM order_items oi
     JOIN orders o ON o.id = oi.order_id
     LEFT JOIN books b ON b.id = oi.book_id
     WHERE oi.download_token = $1`,
    [req.params.token]
  );
  if (!rows.length) return res.status(404).send('Download link not found.');
  const item = rows[0];

  if (item.status !== 'completed') return res.status(403).send('This order is not marked as completed yet.');
  if (new Date(item.download_expires_at) < new Date()) return res.status(410).send('This download link has expired.');
  if (!item.book_file_path) return res.status(404).send('No downloadable file has been uploaded for this book yet. Please contact the church office.');

  const filePath = path.join(__dirname, '..', 'uploads', 'books', path.basename(item.book_file_path));
  if (!fs.existsSync(filePath)) return res.status(404).send('File missing on server.');

  res.download(filePath, item.book_file_name || 'book' + path.extname(filePath));
});

module.exports = router;

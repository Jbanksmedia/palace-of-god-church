const express = require('express');
const fs = require('fs');
const path = require('path');
const pool = require('../db/pool');
const { requireAdmin, requireRole } = require('../middleware/auth');
const { uploadBookAssets } = require('../middleware/upload');

const router = express.Router();

function toPublicBook(row, { includeFileFlag = true } = {}) {
  return {
    id: row.id,
    title: row.title,
    author: row.author,
    price: '₦' + Number(row.price_num).toLocaleString(),
    priceNum: row.price_num,
    desc: row.description,
    pages: row.pages,
    content: row.preview_content,
    cover: row.cover_path ? `/uploads/covers/${path.basename(row.cover_path)}` : '',
    hasFullBook: includeFileFlag ? !!row.book_file_path : undefined,
    bookFileName: row.book_file_name || ''
  };
}

// GET /api/books — public catalog
router.get('/', async (req, res) => {
  const { rows } = await pool.query('SELECT * FROM books ORDER BY id ASC');
  res.json(rows.map((r) => toPublicBook(r)));
});

// GET /api/books/:id — single book (for reader.html preview)
router.get('/:id', async (req, res) => {
  const { rows } = await pool.query('SELECT * FROM books WHERE id = $1', [req.params.id]);
  if (!rows.length) return res.status(404).json({ error: 'Book not found' });
  res.json(toPublicBook(rows[0]));
});

// POST /api/books — admin, create (multipart: cover, bookFile, + fields)
router.post('/', requireAdmin, requireRole('super_admin','publication'), uploadBookAssets.fields([{ name: 'cover', maxCount: 1 }, { name: 'bookFile', maxCount: 1 }]), async (req, res) => {
  try {
    const { title, author, priceNum, desc, pages, content } = req.body;
    if (!title || !author || !priceNum) return res.status(400).json({ error: 'title, author, and priceNum are required' });

    const coverFile = req.files?.cover?.[0];
    const bookFile = req.files?.bookFile?.[0];

    const { rows } = await pool.query(
      `INSERT INTO books (title, author, price_num, description, pages, preview_content, cover_path, book_file_path, book_file_name)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
      [title, author, parseInt(priceNum, 10), desc || '', parseInt(pages, 10) || 0, content || '<p>Preview coming soon.</p>',
       coverFile ? coverFile.filename : null, bookFile ? bookFile.filename : null, bookFile ? bookFile.originalname : null]
    );
    res.status(201).json(toPublicBook(rows[0]));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message || 'Failed to create book' });
  }
});

// PUT /api/books/:id — admin, update (cover/bookFile optional — only replaced if provided)
router.put('/:id', requireAdmin, requireRole('super_admin','publication'), uploadBookAssets.fields([{ name: 'cover', maxCount: 1 }, { name: 'bookFile', maxCount: 1 }]), async (req, res) => {
  try {
    const { rows: existingRows } = await pool.query('SELECT * FROM books WHERE id = $1', [req.params.id]);
    if (!existingRows.length) return res.status(404).json({ error: 'Book not found' });
    const existing = existingRows[0];

    const { title, author, priceNum, desc, pages, content } = req.body;
    const coverFile = req.files?.cover?.[0];
    const bookFile = req.files?.bookFile?.[0];

    const coverPath = coverFile ? coverFile.filename : existing.cover_path;
    const bookFilePath = bookFile ? bookFile.filename : existing.book_file_path;
    const bookFileName = bookFile ? bookFile.originalname : existing.book_file_name;

    // Clean up replaced files
    if (coverFile && existing.cover_path) safeUnlink('covers', existing.cover_path);
    if (bookFile && existing.book_file_path) safeUnlink('books', existing.book_file_path);

    const { rows } = await pool.query(
      `UPDATE books SET title=$1, author=$2, price_num=$3, description=$4, pages=$5, preview_content=$6,
       cover_path=$7, book_file_path=$8, book_file_name=$9, updated_at=now() WHERE id=$10 RETURNING *`,
      [title ?? existing.title, author ?? existing.author, priceNum ? parseInt(priceNum, 10) : existing.price_num,
       desc ?? existing.description, pages ? parseInt(pages, 10) : existing.pages, content ?? existing.preview_content,
       coverPath, bookFilePath, bookFileName, req.params.id]
    );
    res.json(toPublicBook(rows[0]));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message || 'Failed to update book' });
  }
});

// DELETE /api/books/:id — admin
router.delete('/:id', requireAdmin, requireRole('super_admin','publication'), async (req, res) => {
  const { rows } = await pool.query('SELECT * FROM books WHERE id = $1', [req.params.id]);
  if (!rows.length) return res.status(404).json({ error: 'Book not found' });
  if (rows[0].cover_path) safeUnlink('covers', rows[0].cover_path);
  if (rows[0].book_file_path) safeUnlink('books', rows[0].book_file_path);
  await pool.query('DELETE FROM books WHERE id = $1', [req.params.id]);
  res.json({ ok: true });
});

function safeUnlink(subdir, filename) {
  const p = path.join(__dirname, '..', 'uploads', subdir, path.basename(filename));
  fs.unlink(p, () => {});
}

module.exports = router;

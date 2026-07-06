require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const pool = require('./db/pool');
const seed = require('./db/seed');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json({ limit: '2mb' }));

// Public uploads (covers + gallery images are servable directly; books are NOT
// exposed here — they're only accessible via the token-gated /api/download route)
app.use('/uploads/covers', express.static(path.join(__dirname, 'uploads', 'covers')));
app.use('/uploads/gallery', express.static(path.join(__dirname, 'uploads', 'gallery')));

// API routes
app.use('/api/admin', require('./routes/admin'));
app.use('/api/books', require('./routes/books'));
app.use('/api/gallery', require('./routes/gallery'));
app.use('/api/stream', require('./routes/stream'));
app.use('/api/orders', require('./routes/orders'));
app.use('/api/download', require('./routes/download'));
app.use('/api/sermons', require('./routes/sermons'));
app.use('/api', require('./routes/content')); // /api/events

// Serve the frontend (public/ contains the existing site HTML/CSS/JS)
app.use(express.static(path.join(__dirname, 'public')));

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: err.message || 'Server error' });
});

async function start() {
  try {
    await pool.query('SELECT 1'); // fail fast if DB is unreachable
    await seed();
    app.listen(PORT, () => console.log(`Palace of God Bible Church server running on port ${PORT}`));
  } catch (err) {
    console.error('Failed to start server — check your DATABASE_URL.');
    console.error(err);
    process.exit(1);
  }
}

start();

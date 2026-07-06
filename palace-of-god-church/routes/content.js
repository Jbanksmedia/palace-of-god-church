const express = require('express');
const pool = require('../db/pool');

const router = express.Router();

router.get('/events', async (req, res) => {
  const { rows } = await pool.query('SELECT * FROM events ORDER BY id ASC');
  res.json(rows.map((r) => ({ month: r.month, day: r.day, title: r.title, time: r.event_time, location: r.location, desc: r.description, tag: r.tag })));
});

module.exports = router;

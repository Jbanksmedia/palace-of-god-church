const express = require('express');
const crypto = require('crypto');
const pool = require('../db/pool');
const { requireAdmin, requireRole } = require('../middleware/auth');
const { sendOrderEmail } = require('../utils/email');

const router = express.Router();

function toPublicOrder(row) {
  return {
    id: row.order_code,
    customer: `${row.first_name} ${row.last_name}`.trim(),
    email: row.email,
    amount: '₦' + Number(row.amount_total).toLocaleString(),
    date: new Date(row.created_at).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
    status: row.status,
    book: row.book_titles || ''
  };
}

// GET /api/orders — admin only, list all orders (with combined book titles per order)
router.get('/', requireAdmin, requireRole('super_admin','publication'), async (req, res) => {
  const { rows } = await pool.query(`
    SELECT o.*, string_agg(oi.book_title, ', ') AS book_titles
    FROM orders o LEFT JOIN order_items oi ON oi.order_id = o.id
    GROUP BY o.id ORDER BY o.created_at DESC
  `);
  res.json(rows.map(toPublicOrder));
});

// POST /api/orders — public checkout. Body: { firstName, lastName, email, phone, items: [{id}] }
router.post('/', async (req, res) => {
  const client = await pool.connect();
  try {
    const { firstName, lastName, email, phone, items } = req.body;
    if (!firstName || !email || !Array.isArray(items) || !items.length) {
      return res.status(400).json({ error: 'Missing required checkout fields' });
    }

    await client.query('BEGIN');

    const bookIds = items.map((i) => i.id);
    const { rows: books } = await client.query('SELECT * FROM books WHERE id = ANY($1::int[])', [bookIds]);
    if (!books.length) throw new Error('No matching books found');

    const amountTotal = books.reduce((s, b) => s + b.price_num, 0);
    const { rows: countRows } = await client.query('SELECT COUNT(*)::int AS c FROM orders');
    const orderCode = 'GCC-' + String(countRows[0].c + 1).padStart(3, '0');

    const { rows: orderRows } = await client.query(
      `INSERT INTO orders (order_code, first_name, last_name, email, phone, amount_total, status)
       VALUES ($1,$2,$3,$4,$5,$6,'completed') RETURNING *`,
      [orderCode, firstName, lastName || '', email, phone || '', amountTotal]
    );
    const order = orderRows[0];

    const emailItems = [];
    for (const book of books) {
      const token = crypto.randomBytes(24).toString('hex');
      const expires = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days
      await client.query(
        `INSERT INTO order_items (order_id, book_id, book_title, price_num, download_token, download_expires_at)
         VALUES ($1,$2,$3,$4,$5,$6)`,
        [order.id, book.id, book.title, book.price_num, token, expires]
      );
      emailItems.push({ bookTitle: book.title, priceNum: book.price_num, downloadToken: token });
    }

    await client.query('COMMIT');

    // Send email after commit so a failed email never rolls back a paid order
    let emailResult = { skipped: true };
    try {
      emailResult = await sendOrderEmail({
        toEmail: email,
        customerName: `${firstName} ${lastName || ''}`.trim(),
        orderCode,
        items: emailItems,
        amountTotal
      });
    } catch (emailErr) {
      console.error('Order email failed to send:', emailErr);
    }

    res.status(201).json({ orderCode, amountTotal, emailSent: !emailResult.skipped });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ error: err.message || 'Checkout failed' });
  } finally {
    client.release();
  }
});

// PATCH /api/orders/:code/status — admin, e.g. mark refunded
router.patch('/:code/status', requireAdmin, requireRole('super_admin','publication'), async (req, res) => {
  const { status } = req.body;
  if (!['pending', 'completed', 'refunded'].includes(status)) return res.status(400).json({ error: 'Invalid status' });
  const { rows } = await pool.query('UPDATE orders SET status=$1 WHERE order_code=$2 RETURNING *', [status, req.params.code]);
  if (!rows.length) return res.status(404).json({ error: 'Order not found' });
  res.json(toPublicOrder(rows[0]));
});

module.exports = router;

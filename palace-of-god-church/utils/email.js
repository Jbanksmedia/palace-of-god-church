const { Resend } = require('resend');

const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null;

/**
 * Sends an order confirmation email with a secure download link per book.
 * We send links (not raw attachments) so large PDFs/EPUBs never hit email
 * size limits, and so access can be expired/revoked from the database.
 */
async function sendOrderEmail({ toEmail, customerName, orderCode, items, amountTotal }) {
  if (!resend) {
    console.warn('RESEND_API_KEY not set — skipping email send. Order:', orderCode);
    return { skipped: true };
  }

  const baseUrl = process.env.PUBLIC_BASE_URL || 'http://localhost:3000';

  const itemsHtml = items.map(i => `
    <tr>
      <td style="padding:10px 0;border-bottom:1px solid #eee">${escapeHtml(i.bookTitle)}</td>
      <td style="padding:10px 0;border-bottom:1px solid #eee;text-align:right">₦${i.priceNum.toLocaleString()}</td>
      <td style="padding:10px 0;border-bottom:1px solid #eee;text-align:right">
        <a href="${baseUrl}/api/download/${i.downloadToken}" style="color:#B8952A;font-weight:600;text-decoration:none">Download Book</a>
      </td>
    </tr>
  `).join('');

  const html = `
    <div style="font-family:Georgia,serif;max-width:560px;margin:0 auto;color:#1A1209">
      <h2 style="color:#B8952A">Thank you for your purchase, ${escapeHtml(customerName)}!</h2>
      <p>Your order <strong>${orderCode}</strong> has been received. Your book(s) are ready to download below.</p>
      <table style="width:100%;border-collapse:collapse;margin:1.5rem 0">
        <thead><tr>
          <th style="text-align:left;padding-bottom:8px;border-bottom:2px solid #B8952A">Book</th>
          <th style="text-align:right;padding-bottom:8px;border-bottom:2px solid #B8952A">Price</th>
          <th style="text-align:right;padding-bottom:8px;border-bottom:2px solid #B8952A">Link</th>
        </tr></thead>
        <tbody>${itemsHtml}</tbody>
      </table>
      <p style="font-weight:600">Total: ₦${amountTotal.toLocaleString()}</p>
      <p style="font-size:0.85rem;color:#666">Download links expire in 7 days. If you have trouble downloading, reply to this email and we'll help.</p>
      <p style="margin-top:2rem">— Palace of God Bible Church</p>
    </div>
  `;

  return resend.emails.send({
    from: process.env.FROM_EMAIL || 'Palace of God Bible Church <onboarding@resend.dev>',
    to: toEmail,
    subject: `Your order ${orderCode} — Book download ready`,
    html
  });
}

function escapeHtml(str) {
  return String(str || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

module.exports = { sendOrderEmail };

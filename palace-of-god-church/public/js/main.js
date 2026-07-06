/* ═══════════════════════════════════════════════════
   Palace of God Bible Church — Public Site Scripts
   ═══════════════════════════════════════════════════ */

let cart = getCart();
let booksCache = [];

/* ═══ TOAST ═══ */
function showToast(msg) {
  const t = document.getElementById('toast');
  if (!t) return;
  t.textContent = msg;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 3000);
}

/* ═══ CART ═══ */
function addToCart(id) {
  const book = booksCache.find((b) => b.id === id);
  if (!book) return;
  if (cart.find((i) => i.id === id)) { showToast('Already in cart!'); return; }
  cart.push(book);
  saveCart(cart);
  updateCart();
  showToast('Added: ' + book.title);
}

function removeFromCart(id) {
  cart = cart.filter((b) => b.id !== id);
  saveCart(cart);
  updateCart();
}

function updateCart() {
  const countEl = document.getElementById('cartCount');
  const totalEl = document.getElementById('cartTotal');
  const itemsEl = document.getElementById('cartItems');
  const btnEl = document.getElementById('cartBtn');
  if (!countEl) return;
  countEl.textContent = cart.length;
  const total = cart.reduce((s, b) => s + (b.priceNum || 0), 0);
  totalEl.textContent = '₦' + total.toLocaleString();
  itemsEl.innerHTML = cart.length === 0
    ? '<p style="color:var(--muted);font-size:0.88rem;text-align:center;padding:2rem">Your cart is empty</p>'
    : cart.map((b) => `
      <div class="cart-item">
        <div class="cart-item-info">
          <div class="cart-item-title">${escapeHtml(b.title)}</div>
          <div class="cart-item-price">${escapeHtml(b.price)}</div>
        </div>
        <button class="cart-item-remove" onclick="removeFromCart(${b.id})">Remove</button>
      </div>
    `).join('');
  if (btnEl) btnEl.style.display = cart.length > 0 ? 'flex' : (btnEl.dataset.alwaysShow === 'true' ? 'flex' : 'none');
}

function toggleCart() {
  document.getElementById('cartSidebar').classList.toggle('open');
  document.getElementById('cartOverlay').classList.toggle('active');
}

/* ═══ CHECKOUT ═══ */
function showCheckout() {
  if (cart.length === 0) { showToast('Add books to your cart first'); return; }
  toggleCart();
  const total = cart.reduce((s, b) => s + (b.priceNum || 0), 0);
  document.getElementById('co-summary').textContent = cart.map((b) => b.title).join(', ') + ' — ₦' + total.toLocaleString();
  document.getElementById('checkoutModal').classList.add('active');
}
function closeCheckout() { document.getElementById('checkoutModal').classList.remove('active'); }

async function processPayment() {
  const fname = document.getElementById('co-fname').value.trim();
  const lname = document.getElementById('co-lname').value.trim();
  const email = document.getElementById('co-email').value.trim();
  const phone = document.getElementById('co-phone').value.trim();
  if (!fname || !email) { showToast('Please fill in required fields'); return; }

  const payBtn = document.querySelector('#checkoutContent .btn-login');
  if (payBtn) { payBtn.disabled = true; payBtn.textContent = 'Processing…'; }

  try {
    const result = await checkout({ firstName: fname, lastName: lname, email, phone, items: cart.map((b) => ({ id: b.id })) });
    document.getElementById('checkoutContent').innerHTML = `
      <div class="success-box">
        <div class="success-icon">✅</div>
        <h3>Payment Successful!</h3>
        <p>Thank you, ${escapeHtml(fname)}! Your order <strong>${escapeHtml(result.orderCode)}</strong> has been received.<br>
        ${result.emailSent ? `A download link for your book(s) has been sent to ${escapeHtml(email)}.` : `We could not confirm email delivery — please contact the church office if you don't receive your book link shortly.`}</p>
        <button class="btn-primary" style="margin-top:1.5rem" onclick="closeCheckout();cart=[];saveCart(cart);updateCart();location.reload()">Done</button>
      </div>
    `;
  } catch (err) {
    showToast(err.message || 'Payment failed, please try again');
    if (payBtn) { payBtn.disabled = false; payBtn.textContent = 'Pay Now'; }
  }
}

/* ═══ SERMONS (sermons.html) ═══ */
async function renderVideos() {
  const grid = document.getElementById('videosGrid');
  if (!grid) return;
  let videos = [];
  try { videos = await getSermons(); } catch (e) { grid.innerHTML = '<p style="color:var(--muted)">Could not load sermons right now.</p>'; return; }
  grid.innerHTML = videos.map((v) => `
    <div class="video-card" onclick="openVideo('${v.id}','${escapeHtml(v.title)}','${escapeHtml(v.speaker)}, ${v.date}')">
      <div class="video-thumb" style="background:linear-gradient(135deg,#1A1209,#2D2416)">
        <div class="play-btn"><svg viewBox="0 0 24 24"><polygon points="5,3 19,12 5,21"/></svg></div>
      </div>
      <div class="video-info">
        <div class="video-date">${escapeHtml(v.series || '')} · ${escapeHtml(v.date || '')}</div>
        <div class="video-title">${escapeHtml(v.title)}</div>
        <div class="video-speaker">${escapeHtml(v.speaker)}</div>
      </div>
    </div>
  `).join('');
}
function openVideo(id, title, meta) {
  document.getElementById('modalPlayer').innerHTML = `<iframe src="https://www.youtube.com/embed/${id}?autoplay=1" allowfullscreen allow="autoplay"></iframe>`;
  document.getElementById('modalTitle').textContent = title;
  document.getElementById('modalMeta').textContent = meta;
  document.getElementById('videoModal').classList.add('active');
}
function closeModal() {
  document.getElementById('videoModal').classList.remove('active');
  document.getElementById('modalPlayer').innerHTML = '';
}

/* ═══ EVENTS (events.html) ═══ */
async function renderEvents() {
  const list = document.getElementById('eventsList');
  if (!list) return;
  let events = [];
  try { events = await getEventsList(); } catch (e) { list.innerHTML = '<p style="color:var(--muted)">Could not load events right now.</p>'; return; }
  list.innerHTML = events.map((e) => `
    <div class="event-card">
      <div class="event-date-box">
        <div class="event-month">${escapeHtml(e.month)}</div>
        <div class="event-day">${escapeHtml(e.day)}</div>
      </div>
      <div class="event-body">
        <div class="event-title">${escapeHtml(e.title)}</div>
        <div class="event-meta">🕐 ${escapeHtml(e.time)} &nbsp;·&nbsp; 📍 ${escapeHtml(e.location)}</div>
        <div class="event-desc">${escapeHtml(e.desc)}</div>
        <span class="event-tag">${escapeHtml(e.tag)}</span>
      </div>
    </div>
  `).join('');
}

/* ═══ GALLERY (gallery.html) — shows admin-uploaded photos from the database ═══ */
async function renderGallery() {
  const grid = document.getElementById('galleryGrid');
  if (!grid) return;
  let images = [];
  try { images = await getGalleryImages(); } catch (e) { grid.innerHTML = '<p style="color:var(--muted)">Could not load the gallery right now.</p>'; return; }
  if (images.length > 0) {
    grid.innerHTML = images.map((img) => `
      <div class="gallery-item">
        <img src="${img.dataUrl}" alt="${escapeHtml(img.caption || 'Church photo')}" loading="lazy">
      </div>
    `).join('');
  } else {
    grid.innerHTML = '<div class="gallery-empty-state">No photos yet — check back soon!</div>';
  }
}

/* ═══ BOOKS (books.html) ═══ */
async function renderBooks() {
  const grid = document.getElementById('booksGrid');
  if (!grid) return;
  try { booksCache = await getBooks(); } catch (e) { grid.innerHTML = '<p style="color:var(--muted)">Could not load books right now.</p>'; return; }
  grid.innerHTML = booksCache.map((b) => `
    <div class="book-card">
      <div class="book-cover">
        <div class="book-cover-img" style="position:relative">
          ${b.cover ? `<img class="book-cover-actual" src="${b.cover}" alt="${escapeHtml(b.title)}">` : `
            <div style="font-size:1.5rem;margin-bottom:0.75rem">✦</div>
            <div class="book-cover-title">${escapeHtml(b.title)}</div>
            <div class="book-cover-author">${escapeHtml(b.author)}</div>
          `}
        </div>
        <div class="book-cover-strip"></div>
      </div>
      <div class="book-info">
        <div class="book-title">${escapeHtml(b.title)}</div>
        <div class="book-author">${escapeHtml(b.author)}</div>
        <div class="book-price">${escapeHtml(b.price)}</div>
        <div class="book-actions">
          <a class="btn-read" href="reader.html?id=${b.id}" style="text-decoration:none;text-align:center;display:inline-block">Read Free</a>
          <button class="btn-buy" onclick="addToCart(${b.id})">Buy Book</button>
        </div>
      </div>
    </div>
  `).join('');
}

/* ═══ READER (reader.html) ═══ */
async function loadReaderBook() {
  const container = document.getElementById('readerContent');
  if (!container) return;
  const params = new URLSearchParams(window.location.search);
  const id = parseInt(params.get('id'), 10);
  let book;
  try {
    book = id ? await getBook(id) : (await getBooks())[0];
  } catch (e) {
    container.innerHTML = '<p>Book not found.</p>'; return;
  }
  if (!book) { container.innerHTML = '<p>Book not found.</p>'; return; }
  booksCache = [book, ...booksCache.filter((b) => b.id !== book.id)];
  container.innerHTML = `
    <div class="reader-header">
      <div class="reader-title">${escapeHtml(book.title)}</div>
      <div class="reader-meta">By ${escapeHtml(book.author)} · ${book.pages} pages</div>
    </div>
    <div class="reader-content">${book.content}<p style="color:var(--gold);font-style:italic;margin-top:2rem">— End of Preview — Purchase the full book to continue reading.</p></div>
    <div class="reader-nav">
      <a class="btn-read" href="books.html" style="text-decoration:none;text-align:center;display:inline-block">← Back</a>
      <button class="btn-buy" onclick="addToCart(${book.id});window.location.href='books.html'">Buy Full Book — ${escapeHtml(book.price)}</button>
    </div>
  `;
}

/* ═══ LIVE STREAM (live.html) ═══ */
async function loadStreamState() {
  const player = document.getElementById('publicStreamPlayer');
  if (!player) return;
  let state;
  try { state = await getStreamState(); } catch (e) { return; }
  if (state.isLive && state.url) {
    player.innerHTML = `<iframe src="${state.url}?autoplay=1" width="100%" height="100%" frameborder="0" allowfullscreen allow="autoplay"></iframe>`;
  } else {
    player.innerHTML = `<div class="stream-offline"><div class="icon">📡</div><p>No service is currently live.<br>Join us Sunday at 7:00 AM. or Tuesday at 9:00 AM.</p></div>`;
  }
}

/* ═══ UTIL ═══ */
function escapeHtml(str) {
  if (str === undefined || str === null) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/* ═══ INIT (runs on every public page) ═══ */
document.addEventListener('DOMContentLoaded', async () => {
  updateCart();
  await Promise.all([renderVideos(), renderEvents(), renderGallery(), renderBooks()]);
  await loadReaderBook();
  loadStreamState();
});

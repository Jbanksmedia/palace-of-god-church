/* ═══════════════════════════════════════════════════
   Palace of God Bible Church — Data Layer
   All persistence now lives in the Postgres database via
   the /api/* endpoints on this same server. Admin-only
   endpoints require the bearer token from adminLogin().
   ═══════════════════════════════════════════════════ */

const API_BASE = ''; // same-origin — server.js serves both the API and this frontend

function adminToken() { return localStorage.getItem('pogbc_admin_token'); }
function setAdminToken(token) { token ? localStorage.setItem('pogbc_admin_token', token) : localStorage.removeItem('pogbc_admin_token'); }
function isAdminLoggedIn() { return !!adminToken(); }
function adminRole() { return localStorage.getItem('pogbc_admin_role'); }
function setAdminRole(role) { role ? localStorage.setItem('pogbc_admin_role', role) : localStorage.removeItem('pogbc_admin_role'); }

async function apiFetch(path, options = {}) {
  const headers = Object.assign({}, options.headers);
  if (!(options.body instanceof FormData) && options.body) headers['Content-Type'] = 'application/json';
  if (options.auth) headers['Authorization'] = 'Bearer ' + adminToken();
  const res = await fetch(API_BASE + path, { ...options, headers });
  if (res.status === 401) { setAdminToken(null); }
  if (!res.ok) {
    let msg = 'Request failed';
    try { msg = (await res.json()).error || msg; } catch (e) {}
    throw new Error(msg);
  }
  const ct = res.headers.get('content-type') || '';
  return ct.includes('application/json') ? res.json() : res.text();
}

/* ── BOOKS ── */
async function getBooks() { return apiFetch('/api/books'); }
async function getBook(id) { return apiFetch('/api/books/' + id); }
async function createBook(formData) { return apiFetch('/api/books', { method: 'POST', body: formData, auth: true }); }
async function updateBook(id, formData) { return apiFetch('/api/books/' + id, { method: 'PUT', body: formData, auth: true }); }
async function deleteBookApi(id) { return apiFetch('/api/books/' + id, { method: 'DELETE', auth: true }); }

/* ── GALLERY ── */
async function getGalleryImages() { return apiFetch('/api/gallery'); }
async function uploadGalleryFiles(fileList) {
  const fd = new FormData();
  Array.from(fileList).forEach((f) => fd.append('images', f));
  return apiFetch('/api/gallery', { method: 'POST', body: fd, auth: true });
}
async function deleteGalleryImageApi(id) { return apiFetch('/api/gallery/' + id, { method: 'DELETE', auth: true }); }

/* ── ORDERS ── */
async function getOrders() { return apiFetch('/api/orders', { auth: true }); }
async function checkout(payload) { return apiFetch('/api/orders', { method: 'POST', body: JSON.stringify(payload) }); }
async function setOrderStatus(code, status) { return apiFetch(`/api/orders/${code}/status`, { method: 'PATCH', body: JSON.stringify({ status }), auth: true }); }

/* ── STREAM ── */
async function getStreamState() { return apiFetch('/api/stream'); }
async function saveStreamState(state) { return apiFetch('/api/stream', { method: 'PUT', body: JSON.stringify(state), auth: true }); }

/* ── SERMONS / EVENTS ── */
async function getSermons() { return apiFetch('/api/sermons'); }
async function getEventsList() { return apiFetch('/api/events'); }
async function createSermon(payload) { return apiFetch('/api/sermons', { method: 'POST', body: JSON.stringify(payload), auth: true }); }
async function updateSermon(dbId, payload) { return apiFetch('/api/sermons/' + dbId, { method: 'PUT', body: JSON.stringify(payload), auth: true }); }
async function deleteSermonApi(dbId) { return apiFetch('/api/sermons/' + dbId, { method: 'DELETE', auth: true }); }

/* ── ADMIN AUTH ── */
async function adminLoginApi(email, password) {
  const { token, role } = await apiFetch('/api/admin/login', { method: 'POST', body: JSON.stringify({ email, password }) });
  setAdminToken(token);
  setAdminRole(role);
  return { token, role };
}

/* ── STAFF ACCOUNTS (super_admin only) ── */
async function getStaffUsers() { return apiFetch('/api/admin/users', { auth: true }); }
async function createStaffUser(email, password, role) { return apiFetch('/api/admin/users', { method: 'POST', body: JSON.stringify({ email, password, role }), auth: true }); }
async function deleteStaffUser(id) { return apiFetch('/api/admin/users/' + id, { method: 'DELETE', auth: true }); }

/* ── CART (kept client-side only — it's a shopping-cart-in-progress, not durable data) ── */
const CART_KEY = 'pogbc_cart_v2';
function getCart() { try { return JSON.parse(sessionStorage.getItem(CART_KEY)) || []; } catch (e) { return []; } }
function saveCart(cart) { sessionStorage.setItem(CART_KEY, JSON.stringify(cart)); }

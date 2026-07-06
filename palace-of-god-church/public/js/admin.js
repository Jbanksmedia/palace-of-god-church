/* ═══════════════════════════════════════════════════
   Palace of God Bible Church — Admin Panel Scripts
   ═══════════════════════════════════════════════════ */

let editingBookId = null;
let bfCoverFile = null;   // pending File object for the book cover
let bfBookFile = null;    // pending File object for the full book (pdf/epub/mobi)
let bfExistingCoverUrl = '';
let galleryPendingFiles = []; // File objects staged for preview before upload

/* ═══ AUTH ═══ */
async function adminLogin() {
  const email = document.getElementById('adminEmail').value;
  const pass = document.getElementById('adminPass').value;
  try {
    const { role } = await adminLoginApi(email, pass);
    document.getElementById('adminLoginWrap').style.display = 'none';
    document.getElementById('adminDashboard').style.display = 'block';
    applyRoleVisibility(role);
    populateAdmin();
  } catch (err) {
    showToast(err.message || 'Invalid credentials');
  }
}
function adminLogout() {
  setAdminToken(null);
  setAdminRole(null);
  document.getElementById('adminDashboard').style.display = 'none';
  document.getElementById('adminLoginWrap').style.display = 'flex';
}

function checkAdminSession() {
  if (isAdminLoggedIn()) {
    document.getElementById('adminLoginWrap').style.display = 'none';
    document.getElementById('adminDashboard').style.display = 'block';
    applyRoleVisibility(adminRole());
    populateAdmin();
  }
}

/* Show only the nav items/panels this role is allowed to see, and land on
   the first one available (rather than "Overview", which only super_admin sees). */
function applyRoleVisibility(role) {
  const navItems = document.querySelectorAll('.admin-nav-item[data-roles]');
  let firstAllowed = null;
  navItems.forEach((item) => {
    const allowed = item.dataset.roles.split(',');
    const canSee = allowed.includes(role);
    item.style.display = canSee ? '' : 'none';
    if (canSee && !firstAllowed) firstAllowed = item.id.replace('aNav-', '');
  });
  if (firstAllowed) switchAdmin(firstAllowed);
}

/* ═══ PANEL SWITCHING ═══ */
function switchAdmin(panel) {
  document.querySelectorAll('.admin-panel').forEach((p) => p.classList.remove('active'));
  document.getElementById('panel-' + panel).classList.add('active');
  document.querySelectorAll('.admin-nav-item').forEach((n) => n.classList.remove('active'));
  document.getElementById('aNav-' + panel).classList.add('active');
  const titles = { overview: 'Overview', purchases: 'Purchase Records', books: 'Book Catalog', sermons: 'Sermon Archive', gallery: 'Photo Gallery', stream: 'Live Stream Control', staff: 'Staff Accounts' };
  document.getElementById('adminPanelTitle').textContent = titles[panel];
}

function statusBadge(s) {
  return `<span class="status-badge ${s}">${s.charAt(0).toUpperCase() + s.slice(1)}</span>`;
}

/* ═══ POPULATE ═══ */
let ordersCache = [];
let booksAdminCache = [];
let sermonsAdminCache = [];

async function populateAdmin() {
  const role = adminRole();
  const canSeeOrders = role === 'super_admin' || role === 'publication';

  try {
    const tasks = [
      canSeeOrders ? getOrders() : Promise.resolve([]),
      getBooks(),
      getSermons()
    ];
    [ordersCache, booksAdminCache, sermonsAdminCache] = await Promise.all(tasks);
  } catch (err) {
    if (!isAdminLoggedIn()) { adminLogout(); return; }
    showToast('Could not load dashboard data: ' + err.message);
    return;
  }

  if (canSeeOrders) {
    document.getElementById('recentOrders').innerHTML = ordersCache.slice(0, 5).map((o) => `
      <tr><td>${o.id}</td><td>${escapeHtml(o.customer)}</td><td>${escapeHtml(o.book)}</td><td style="font-weight:600;color:var(--gold)">${o.amount}</td><td>${o.date}</td><td>${statusBadge(o.status)}</td></tr>
    `).join('');
    renderAllOrders();

    const kRevenue = ordersCache.filter((o) => o.status === 'completed').reduce((s, o) => s + parseInt((o.amount || '').replace(/[^\d]/g, '') || 0, 10), 0);
    const kSold = ordersCache.filter((o) => o.status === 'completed').length;
    const kPending = ordersCache.filter((o) => o.status === 'pending').length;
    document.getElementById('kpiRevenue').textContent = '₦' + kRevenue.toLocaleString();
    document.getElementById('kpiSold').textContent = kSold;
    document.getElementById('kpiPending').textContent = kPending;
  }

  renderBooksAdmin();
  renderSermonsAdmin();
  await renderGalleryAdmin();
  loadAdminStreamState();
  if (role === 'super_admin') renderStaffAdmin();
}

function renderAllOrders() {
  const filter = document.getElementById('filterStatus')?.value || 'all';
  const filtered = filter === 'all' ? ordersCache : ordersCache.filter((o) => o.status === filter);
  document.getElementById('allOrders').innerHTML = filtered.map((o) => `
    <tr><td>${o.id}</td><td>${escapeHtml(o.customer)}</td><td>${escapeHtml(o.email)}</td><td>${escapeHtml(o.book)}</td><td style="font-weight:600;color:var(--gold)">${o.amount}</td><td>${o.date}</td><td>${statusBadge(o.status)}</td></tr>
  `).join('');
}
function filterOrders() { renderAllOrders(); }

/* ═══════════════════════════════════════
   GALLERY — PREVIEW THEN UPLOAD
   ═══════════════════════════════════════ */
async function renderGalleryAdmin() {
  const wrap = document.getElementById('adminGalleryGrid');
  if (!wrap) return;
  let images = [];
  try { images = await getGalleryImages(); } catch (e) { wrap.innerHTML = '<p style="color:var(--muted)">Could not load gallery.</p>'; return; }
  if (images.length === 0) {
    wrap.innerHTML = '<p style="color:var(--muted);font-size:0.88rem;padding:1rem 0">No photos uploaded yet. Add some above — they will appear on the public Gallery page.</p>';
    return;
  }
  wrap.innerHTML = images.map((img) => `
    <div class="admin-gallery-item">
      <img src="${img.dataUrl}" alt="${escapeHtml(img.caption || '')}">
      <button class="remove-photo" onclick="deleteGalleryImage(${img.id})" title="Remove photo">✕</button>
      ${img.caption ? `<div class="caption-bar">${escapeHtml(img.caption)}</div>` : ''}
    </div>
  `).join('');
}

/* Stage files for preview — nothing is uploaded to the server yet */
function handleGalleryFiles(fileList) {
  const files = Array.from(fileList).filter((f) => f.type.startsWith('image/'));
  if (files.length === 0) { showToast('Please select image files'); return; }
  galleryPendingFiles = galleryPendingFiles.concat(files);
  renderGalleryPending();
}

function renderGalleryPending() {
  const wrap = document.getElementById('galleryPendingWrap');
  const grid = document.getElementById('galleryPendingGrid');
  if (!wrap || !grid) return;
  if (galleryPendingFiles.length === 0) { wrap.style.display = 'none'; grid.innerHTML = ''; return; }
  wrap.style.display = 'block';
  grid.innerHTML = galleryPendingFiles.map((file, i) => `
    <div class="admin-gallery-item pending">
      <img src="${URL.createObjectURL(file)}" alt="${escapeHtml(file.name)}">
      <button class="remove-photo" onclick="removeGalleryPending(${i})" title="Remove">✕</button>
      <div class="caption-bar">${escapeHtml(file.name)}</div>
    </div>
  `).join('');
}

function removeGalleryPending(index) {
  galleryPendingFiles.splice(index, 1);
  renderGalleryPending();
}

function cancelGalleryPending() {
  galleryPendingFiles = [];
  renderGalleryPending();
}

async function confirmGalleryUpload() {
  if (galleryPendingFiles.length === 0) return;
  try {
    await uploadGalleryFiles(galleryPendingFiles);
    showToast(galleryPendingFiles.length > 1 ? `${galleryPendingFiles.length} photos uploaded!` : 'Photo uploaded!');
    galleryPendingFiles = [];
    renderGalleryPending();
    await renderGalleryAdmin();
  } catch (err) {
    showToast('Upload failed: ' + err.message);
  }
}

async function deleteGalleryImage(id) {
  try {
    await deleteGalleryImageApi(id);
    await renderGalleryAdmin();
    showToast('Photo removed');
  } catch (err) {
    showToast('Could not remove photo: ' + err.message);
  }
}

/* Dropzone wiring — selecting/dropping files only stages a preview */
function setupGalleryDropzone() {
  const dropzone = document.getElementById('galleryDropzone');
  const input = document.getElementById('galleryFileInput');
  if (!dropzone || !input) return;
  dropzone.addEventListener('click', () => input.click());
  input.addEventListener('change', (e) => { if (e.target.files.length) handleGalleryFiles(e.target.files); input.value = ''; });
  ['dragover', 'dragenter'].forEach((evt) => dropzone.addEventListener(evt, (e) => { e.preventDefault(); dropzone.classList.add('dragover'); }));
  ['dragleave', 'drop'].forEach((evt) => dropzone.addEventListener(evt, (e) => { e.preventDefault(); dropzone.classList.remove('dragover'); }));
  dropzone.addEventListener('drop', (e) => { if (e.dataTransfer.files.length) handleGalleryFiles(e.dataTransfer.files); });
}

/* ═══════════════════════════════════════
   BOOKS — ADD / EDIT / DELETE (cover + full book file)
   ═══════════════════════════════════════ */
function renderBooksAdmin() {
  document.getElementById('booksAdmin').innerHTML = booksAdminCache.map((b) => {
    const sold = ordersCache.filter((o) => o.book && o.book.includes(b.title) && o.status === 'completed').length;
    return `<tr>
      <td>${escapeHtml(b.title)}</td>
      <td>${escapeHtml(b.price)}</td>
      <td>${sold}${b.hasFullBook ? '' : ' <span style="color:var(--red,#c0392b);font-size:0.72rem">(no file)</span>'}</td>
      <td style="color:var(--green)">₦${(sold * b.priceNum).toLocaleString()}</td>
      <td>
        <button class="btn-icon-action" onclick="openBookForm(${b.id})">Edit</button>
        <button class="btn-icon-action danger" onclick="deleteBook(${b.id})">Delete</button>
      </td>
    </tr>`;
  }).join('');
}

function openBookForm(id) {
  editingBookId = id || null;
  const book = id ? booksAdminCache.find((b) => b.id === id) : null;
  bfCoverFile = null;
  bfBookFile = null;
  bfExistingCoverUrl = book ? book.cover : '';

  document.getElementById('bookFormTitle').textContent = book ? 'Edit Book' : 'Add New Book';
  document.getElementById('bf-title').value = book ? book.title : '';
  document.getElementById('bf-author').value = book ? book.author : 'Apostle Michael Akpor';
  document.getElementById('bf-price').value = book ? book.priceNum : '';
  document.getElementById('bf-pages').value = book ? book.pages : '';
  document.getElementById('bf-desc').value = book ? book.desc : '';
  document.getElementById('bf-content').value = book ? stripHtmlToPlain(book.content) : '';
  updateCoverPreview(bfExistingCoverUrl);

  const fileCurrent = document.getElementById('bf-file-current');
  document.getElementById('bf-bookfile').value = '';
  if (book && book.hasFullBook) {
    fileCurrent.style.display = 'block';
    fileCurrent.textContent = '📄 Current file: ' + (book.bookFileName || 'uploaded');
  } else {
    fileCurrent.style.display = 'none';
  }

  document.getElementById('bookFormModal').classList.add('active');
}

function closeBookForm() {
  document.getElementById('bookFormModal').classList.remove('active');
  editingBookId = null;
  bfCoverFile = null;
  bfBookFile = null;
}

function updateCoverPreview(url) {
  const preview = document.getElementById('bf-cover-preview');
  preview.innerHTML = url ? `<img src="${url}" alt="Cover preview">` : '✦';
}

function handleBookCoverUpload(input) {
  const file = input.files[0];
  if (!file || !file.type.startsWith('image/')) return;
  bfCoverFile = file;
  updateCoverPreview(URL.createObjectURL(file));
}

document.addEventListener('change', (e) => {
  if (e.target && e.target.id === 'bf-bookfile') {
    bfBookFile = e.target.files[0] || null;
  }
});

function stripHtmlToPlain(html) {
  if (!html) return '';
  return html.replace(/<br\s*\/?>/gi, '\n').replace(/<\/p>/gi, '\n\n').replace(/<[^>]+>/g, '').trim();
}

async function saveBookForm() {
  const title = document.getElementById('bf-title').value.trim();
  const author = document.getElementById('bf-author').value.trim();
  const priceNum = parseInt(document.getElementById('bf-price').value, 10);
  const pages = parseInt(document.getElementById('bf-pages').value, 10) || 0;
  const desc = document.getElementById('bf-desc').value.trim();
  const contentPlain = document.getElementById('bf-content').value.trim();

  if (!title || !author || !priceNum) {
    showToast('Please fill in title, author, and price');
    return;
  }

  const fd = new FormData();
  fd.append('title', title);
  fd.append('author', author);
  fd.append('priceNum', priceNum);
  fd.append('pages', pages);
  fd.append('desc', desc);
  fd.append('content', contentPlain ? plainToHtmlParagraphs(contentPlain) : '');
  if (bfCoverFile) fd.append('cover', bfCoverFile);
  if (bfBookFile) fd.append('bookFile', bfBookFile);

  try {
    if (editingBookId) {
      await updateBook(editingBookId, fd);
      showToast('Book updated!');
    } else {
      await createBook(fd);
      showToast('Book added!');
    }
    booksAdminCache = await getBooks();
    renderBooksAdmin();
    closeBookForm();
  } catch (err) {
    showToast('Could not save book: ' + err.message);
  }
}

function plainToHtmlParagraphs(text) {
  return text.split(/\n\s*\n/).map((p) => `<p>${escapeHtml(p.trim()).replace(/\n/g, '<br>')}</p>`).join('');
}

async function deleteBook(id) {
  if (!confirm('Remove this book from the catalog? This cannot be undone.')) return;
  try {
    await deleteBookApi(id);
    booksAdminCache = await getBooks();
    renderBooksAdmin();
    showToast('Book removed');
  } catch (err) {
    showToast('Could not delete book: ' + err.message);
  }
}

/* ═══════════════════════════════════════
   SERMONS — ADD / EDIT / DELETE
   ═══════════════════════════════════════ */
let editingSermonDbId = null;

function renderSermonsAdmin() {
  const tbody = document.getElementById('sermonsAdmin');
  if (!tbody) return;
  tbody.innerHTML = sermonsAdminCache.map((s) => `
    <tr>
      <td>${escapeHtml(s.title)}</td>
      <td>${escapeHtml(s.speaker || '')}</td>
      <td>${escapeHtml(s.date || '')}</td>
      <td>${escapeHtml(s.series || '')}</td>
      <td>
        <button class="btn-icon-action" onclick="openSermonForm(${s.dbId})">Edit</button>
        <button class="btn-icon-action danger" onclick="deleteSermon(${s.dbId})">Delete</button>
      </td>
    </tr>
  `).join('');
}

function openSermonForm(dbId) {
  editingSermonDbId = dbId || null;
  const sermon = dbId ? sermonsAdminCache.find((s) => s.dbId === dbId) : null;

  document.getElementById('sermonFormTitle').textContent = sermon ? 'Edit Sermon' : 'Add New Sermon';
  document.getElementById('sf-youtube').value = sermon ? sermon.id : '';
  document.getElementById('sf-title').value = sermon ? sermon.title : '';
  document.getElementById('sf-speaker').value = sermon ? sermon.speaker : 'Apostle Michael Akpor';
  document.getElementById('sf-date').value = sermon ? sermon.date : '';
  document.getElementById('sf-series').value = sermon ? sermon.series : '';

  document.getElementById('sermonFormModal').classList.add('active');
}

function closeSermonForm() {
  document.getElementById('sermonFormModal').classList.remove('active');
  editingSermonDbId = null;
}

async function saveSermonForm() {
  const youtubeId = document.getElementById('sf-youtube').value.trim();
  const title = document.getElementById('sf-title').value.trim();
  const speaker = document.getElementById('sf-speaker').value.trim();
  const date = document.getElementById('sf-date').value.trim();
  const series = document.getElementById('sf-series').value.trim();

  if (!youtubeId || !title) {
    showToast('Please provide a YouTube video and a title');
    return;
  }

  const payload = { youtubeId, title, speaker, date, series };

  try {
    if (editingSermonDbId) {
      await updateSermon(editingSermonDbId, payload);
      showToast('Sermon updated!');
    } else {
      await createSermon(payload);
      showToast('Sermon added!');
    }
    sermonsAdminCache = await getSermons();
    renderSermonsAdmin();
    closeSermonForm();
  } catch (err) {
    showToast('Could not save sermon: ' + err.message);
  }
}

async function deleteSermon(dbId) {
  if (!confirm('Remove this sermon from the archive? This cannot be undone.')) return;
  try {
    await deleteSermonApi(dbId);
    sermonsAdminCache = await getSermons();
    renderSermonsAdmin();
    showToast('Sermon removed');
  } catch (err) {
    showToast('Could not delete sermon: ' + err.message);
  }
}

/* ═══════════════════════════════════════
   LIVE STREAM
   ═══════════════════════════════════════ */
async function loadAdminStreamState() {
  const statusEl = document.getElementById('adminStreamStatus');
  if (!statusEl) return;
  let state;
  try { state = await getStreamState(); } catch (e) { return; }
  const statusTextEl = document.getElementById('adminStreamStatusText');
  if (state.isLive) {
    statusEl.className = 'stream-status-indicator live';
    statusTextEl.textContent = 'LIVE — ' + (state.title || 'Live Service');
  } else {
    statusEl.className = 'stream-status-indicator offline';
    statusTextEl.textContent = 'Offline';
  }
  document.getElementById('streamTitle').value = state.title || '';
  document.getElementById('streamUrl').value = state.url || '';
  document.getElementById('streamDesc').value = state.desc || '';
}

async function goLive() {
  const url = document.getElementById('streamUrl').value || 'https://www.youtube.com/embed/dQw4w9WgXcQ';
  const title = document.getElementById('streamTitle').value || 'Live Service';
  const desc = document.getElementById('streamDesc').value || '';
  try {
    await saveStreamState({ isLive: true, url, title, desc });
    await loadAdminStreamState();
    showToast('🔴 Stream is now live! Visit the Live page to view.');
  } catch (err) {
    showToast('Could not go live: ' + err.message);
  }
}
async function endLive() {
  try {
    const state = await getStreamState();
    await saveStreamState({ ...state, isLive: false });
    await loadAdminStreamState();
    showToast('Stream ended');
  } catch (err) {
    showToast('Could not end stream: ' + err.message);
  }
}

/* ═══════════════════════════════════════
   STAFF ACCOUNTS (super_admin only)
   ═══════════════════════════════════════ */
async function renderStaffAdmin() {
  const tbody = document.getElementById('staffTable');
  if (!tbody) return;
  let users = [];
  try { users = await getStaffUsers(); } catch (e) { tbody.innerHTML = `<tr><td colspan="4">Could not load staff accounts.</td></tr>`; return; }
  const roleLabel = { super_admin: 'Super Admin', media: 'Media Team', publication: 'Publication Dept' };
  tbody.innerHTML = users.map((u) => `
    <tr>
      <td>${escapeHtml(u.email)}</td>
      <td>${roleLabel[u.role] || u.role}</td>
      <td>${new Date(u.created_at).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}</td>
      <td><button class="btn-icon-action danger" onclick="deleteStaffAccount(${u.id})">Delete</button></td>
    </tr>
  `).join('');
}

async function addStaffUser() {
  const email = document.getElementById('staff-email').value.trim();
  const password = document.getElementById('staff-password').value;
  const role = document.getElementById('staff-role').value;
  if (!email || !password) { showToast('Please fill in email and password'); return; }
  try {
    await createStaffUser(email, password, role);
    document.getElementById('staff-email').value = '';
    document.getElementById('staff-password').value = '';
    showToast('Staff account created!');
    renderStaffAdmin();
  } catch (err) {
    showToast('Could not create account: ' + err.message);
  }
}

async function deleteStaffAccount(id) {
  if (!confirm('Remove this staff account? They will immediately lose access.')) return;
  try {
    await deleteStaffUser(id);
    showToast('Staff account removed');
    renderStaffAdmin();
  } catch (err) {
    showToast('Could not remove account: ' + err.message);
  }
}

/* ═══ INIT ═══ */
document.addEventListener('DOMContentLoaded', () => {
  checkAdminSession();
  setupGalleryDropzone();
});

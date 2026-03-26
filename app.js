// ─── State ───────────────────────────────────────────────────────────────────
let allProducts = [];
let allHistory = [];
let editingProductId = null;
let selectedStockProduct = null;
let currentOp = 'add';

// ─── Init ────────────────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  setupTitlebar();
  setupNav();
  setupProductModal();
  setupStockEntry();
  setupHistory();
  loadDashboard();

  document.getElementById('current-date').textContent = new Date().toLocaleDateString('en-US', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
  });
});

// ─── Titlebar ─────────────────────────────────────────────────────────────────
function setupTitlebar() {
  document.getElementById('btn-minimize').onclick = () => window.api.minimize();
  document.getElementById('btn-maximize').onclick = () => window.api.maximize();
  document.getElementById('btn-close').onclick = () => window.api.close();
}

// ─── Navigation ───────────────────────────────────────────────────────────────
function setupNav() {
  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const view = btn.dataset.view;
      document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById('view-' + view).classList.add('active');

      if (view === 'dashboard') loadDashboard();
      else if (view === 'products') loadProducts();
      else if (view === 'stock') loadStockEntry();
      else if (view === 'history') loadHistory();
    });
  });
}

// ─── Dashboard ───────────────────────────────────────────────────────────────
async function loadDashboard() {
  const stats = await window.api.getStats();

  document.getElementById('stat-products').textContent = stats.totalProducts;
  document.getElementById('stat-stock').textContent = stats.totalStock.toLocaleString();
  document.getElementById('stat-low').textContent = stats.lowStock;
  document.getElementById('stat-out').textContent = stats.outOfStock;

  // Recent activity
  const actEl = document.getElementById('recent-activity');
  if (!stats.recentActivity.length) {
    actEl.innerHTML = emptyState('No activity yet');
  } else {
    actEl.innerHTML = stats.recentActivity.map(h => `
      <div class="activity-item">
        <span class="activity-badge badge-${h.type}">${h.type}</span>
        <div class="activity-detail">
          <div class="activity-product">${h.product_name}</div>
          <div class="activity-time">${formatDate(h.date)}</div>
        </div>
        <span class="activity-qty">${h.type === 'adjust' ? '→' : (isDeduct(h.type) ? '-' : '+')}${h.quantity}</span>
      </div>
    `).join('');
  }

  // Low stock
  const products = await window.api.getProducts();
  const lowItems = products.filter(p => p.stock <= p.low_stock_alert);
  const lowEl = document.getElementById('low-stock-list');
  if (!lowItems.length) {
    lowEl.innerHTML = emptyState('All stock levels are good ✓');
  } else {
    lowEl.innerHTML = lowItems.map(p => `
      <div class="activity-item">
        <span class="activity-badge ${p.stock === 0 ? 'badge-remove' : 'badge-adjust'}">${p.stock === 0 ? 'OUT' : 'LOW'}</span>
        <div class="activity-detail">
          <div class="activity-product">${p.name}</div>
          <div class="activity-time">${p.category}</div>
        </div>
        <span class="activity-qty">${p.stock} ${p.unit}</span>
      </div>
    `).join('');
  }
}

// ─── Products ─────────────────────────────────────────────────────────────────
async function loadProducts(query = '') {
  allProducts = query ? await window.api.searchProducts(query) : await window.api.getProducts();
  renderProducts();
}

function renderProducts() {
  const tbody = document.getElementById('products-tbody');
  if (!allProducts.length) {
    tbody.innerHTML = `<tr><td colspan="9" style="text-align:center;padding:40px;color:var(--text3)">No products found. Add your first product!</td></tr>`;
    return;
  }
  tbody.innerHTML = allProducts.map(p => {
    const status = p.stock === 0 ? 'out' : p.stock <= p.low_stock_alert ? 'low' : 'ok';
    const statusLabel = { ok: 'In Stock', low: 'Low', out: 'Out of Stock' }[status];
    return `
      <tr>
        <td class="td-product">${escHtml(p.name)}</td>
        <td class="td-sku">${escHtml(p.sku || '—')}</td>
        <td class="td-category">${escHtml(p.category)}</td>
        <td class="td-stock" style="color:${status === 'ok' ? 'var(--green)' : status === 'low' ? 'var(--yellow)' : 'var(--red)'}">${p.stock}</td>
        <td class="td-unit">${escHtml(p.unit)}</td>
        <td class="td-price">${p.cost_price > 0 ? formatCurrency(p.cost_price) : '—'}</td>
        <td class="td-price">${p.sell_price > 0 ? formatCurrency(p.sell_price) : '—'}</td>
        <td><span class="status-pill status-${status}">${statusLabel}</span></td>
        <td>
          <div class="action-btns">
            <button class="icon-btn" onclick="openEditProduct(${p.id})" title="Edit">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
            </button>
            <button class="icon-btn danger" onclick="deleteProduct(${p.id}, '${escHtml(p.name)}')" title="Delete">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a1 1 0 011-1h4a1 1 0 011 1v2"/></svg>
            </button>
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

function setupProductModal() {
  document.getElementById('btn-add-product').onclick = () => openAddProduct();
  document.getElementById('modal-close-btn').onclick = closeModal;
  document.getElementById('modal-cancel-btn').onclick = closeModal;
  document.getElementById('modal-save-btn').onclick = saveProduct;

  const search = document.getElementById('product-search');
  let debounceTimer;
  search.addEventListener('input', () => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => loadProducts(search.value.trim()), 250);
  });
}

function openAddProduct() {
  editingProductId = null;
  document.getElementById('modal-title').textContent = 'Add Product';
  document.getElementById('modal-save-btn').textContent = 'Save Product';
  document.getElementById('initial-stock-group').style.display = '';
  clearModalForm();
  document.getElementById('product-modal').classList.remove('hidden');
  document.getElementById('p-name').focus();
}

function openEditProduct(id) {
  const p = allProducts.find(x => x.id === id);
  if (!p) return;
  editingProductId = id;
  document.getElementById('modal-title').textContent = 'Edit Product';
  document.getElementById('modal-save-btn').textContent = 'Update Product';
  document.getElementById('initial-stock-group').style.display = 'none';
  document.getElementById('p-name').value = p.name;
  document.getElementById('p-sku').value = p.sku || '';
  document.getElementById('p-category').value = p.category || '';
  document.getElementById('p-unit').value = p.unit || 'pcs';
  document.getElementById('p-cost').value = p.cost_price || '';
  document.getElementById('p-sell').value = p.sell_price || '';
  document.getElementById('p-low-alert').value = p.low_stock_alert || 10;
  document.getElementById('product-modal').classList.remove('hidden');
  document.getElementById('p-name').focus();
}

function closeModal() {
  document.getElementById('product-modal').classList.add('hidden');
  editingProductId = null;
}

async function saveProduct() {
  const name = document.getElementById('p-name').value.trim();
  if (!name) { showToast('Product name is required', 'error'); return; }

  const product = {
    name,
    sku: document.getElementById('p-sku').value.trim(),
    category: document.getElementById('p-category').value.trim() || 'General',
    unit: document.getElementById('p-unit').value,
    cost_price: parseFloat(document.getElementById('p-cost').value) || 0,
    sell_price: parseFloat(document.getElementById('p-sell').value) || 0,
    low_stock_alert: parseInt(document.getElementById('p-low-alert').value) || 10,
    stock: parseInt(document.getElementById('p-stock').value) || 0,
  };

  if (editingProductId) {
    product.id = editingProductId;
    await window.api.updateProduct(product);
    showToast('Product updated', 'success');
  } else {
    await window.api.addProduct(product);
    showToast('Product added', 'success');
  }

  closeModal();
  loadProducts(document.getElementById('product-search').value.trim());
}

async function deleteProduct(id, name) {
  if (!confirm(`Delete "${name}"? This will also delete all its stock history.`)) return;
  await window.api.deleteProduct(id);
  showToast(`"${name}" deleted`, 'info');
  loadProducts();
}

function clearModalForm() {
  ['p-name','p-sku','p-category','p-cost','p-sell','p-stock'].forEach(id => {
    document.getElementById(id).value = '';
  });
  document.getElementById('p-unit').value = 'pcs';
  document.getElementById('p-low-alert').value = '10';
}

// ─── Stock Entry ──────────────────────────────────────────────────────────────
async function loadStockEntry() {
  allProducts = await window.api.getProducts();
  loadRecentStockHistory();
}

function setupStockEntry() {
  // Op type buttons
  document.querySelectorAll('.op-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.op-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentOp = btn.dataset.op;
      document.getElementById('qty-label').textContent =
        currentOp === 'adjust' ? 'Set Stock To' : 'Quantity';
    });
  });

  // Product search
  const searchInput = document.getElementById('stock-product-search');
  const dropdown = document.getElementById('stock-product-dropdown');

  searchInput.addEventListener('input', async () => {
    const q = searchInput.value.trim();
    if (!q) { dropdown.classList.add('hidden'); return; }

    const results = await window.api.searchProducts(q);
    if (!results.length) {
      dropdown.innerHTML = `<div class="dropdown-item" style="color:var(--text3)">No products found</div>`;
    } else {
      dropdown.innerHTML = results.map(p => `
        <div class="dropdown-item" onclick="selectStockProduct(${p.id})">
          <span class="d-name">${escHtml(p.name)}</span>
          <span class="d-stock">${p.stock} ${p.unit}</span>
        </div>
      `).join('');
    }
    dropdown.classList.remove('hidden');
  });

  document.addEventListener('click', (e) => {
    if (!e.target.closest('#stock-product-search') && !e.target.closest('#stock-product-dropdown')) {
      dropdown.classList.add('hidden');
    }
  });

  // Submit
  document.getElementById('btn-submit-stock').onclick = submitStockOperation;
}

async function selectStockProduct(id) {
  allProducts = await window.api.getProducts();
  const p = allProducts.find(x => x.id === id);
  if (!p) return;
  selectedStockProduct = p;

  document.getElementById('stock-product-search').value = p.name;
  document.getElementById('stock-product-dropdown').classList.add('hidden');

  const card = document.getElementById('selected-product-card');
  card.classList.remove('hidden');
  card.innerHTML = `
    <div>
      <div class="selected-name">${escHtml(p.name)}</div>
      <div style="font-size:12px;color:var(--text3);margin-top:2px">${p.category} · ${p.unit}</div>
    </div>
    <div class="selected-stock">Stock: <strong>${p.stock}</strong></div>
  `;
}

async function submitStockOperation() {
  if (!selectedStockProduct) { showToast('Please select a product', 'error'); return; }

  const qtyInput = document.getElementById('stock-qty');
  const quantity = parseInt(qtyInput.value);
  if (!quantity || quantity <= 0) { showToast('Enter a valid quantity', 'error'); return; }

  const note = document.getElementById('stock-note').value.trim();
  const result = await window.api.stockOperation({
    productId: selectedStockProduct.id,
    type: currentOp,
    quantity,
    note
  });

  if (result.error) {
    showToast(result.error, 'error');
    return;
  }

  const opLabel = { add: 'Stock added', sell: 'Sale recorded', return: 'Return recorded', damage: 'Damage recorded', remove: 'Stock removed', adjust: 'Stock adjusted' }[currentOp];
  showToast(`${opLabel} — New stock: ${result.newStock}`, 'success');

  // Reset
  qtyInput.value = '';
  document.getElementById('stock-note').value = '';
  selectedStockProduct.stock = result.newStock;

  const card = document.getElementById('selected-product-card');
  card.innerHTML = `
    <div>
      <div class="selected-name">${escHtml(selectedStockProduct.name)}</div>
      <div style="font-size:12px;color:var(--text3);margin-top:2px">${selectedStockProduct.category} · ${selectedStockProduct.unit}</div>
    </div>
    <div class="selected-stock">Stock: <strong>${result.newStock}</strong></div>
  `;

  loadRecentStockHistory();
}

async function loadRecentStockHistory() {
  const history = await window.api.getHistory({ limit: 30 });
  const el = document.getElementById('stock-recent-list');
  if (!history.length) {
    el.innerHTML = emptyState('No entries yet');
    return;
  }
  el.innerHTML = history.map(h => `
    <div class="activity-item">
      <span class="activity-badge badge-${h.type}">${h.type}</span>
      <div class="activity-detail">
        <div class="activity-product">${escHtml(h.product_name)}</div>
        <div class="activity-time">${formatDate(h.date)}${h.note ? ' · ' + escHtml(h.note) : ''}</div>
      </div>
      <span class="activity-qty">${h.type === 'adjust' ? '→' : (isDeduct(h.type) ? '-' : '+')}${h.quantity} ${h.unit}</span>
    </div>
  `).join('');
}

// ─── History ──────────────────────────────────────────────────────────────────
async function loadHistory() {
  allHistory = await window.api.getHistory({ limit: 500 });
  renderHistory();

  const filterInput = document.getElementById('history-filter');
  const typeFilter = document.getElementById('history-type-filter');

  filterInput.oninput = renderHistory;
  typeFilter.onchange = renderHistory;
}

function renderHistory() {
  const q = (document.getElementById('history-filter').value || '').toLowerCase();
  const type = document.getElementById('history-type-filter').value;

  let filtered = allHistory;
  if (q) filtered = filtered.filter(h => h.product_name.toLowerCase().includes(q));
  if (type) filtered = filtered.filter(h => h.type === type);

  const tbody = document.getElementById('history-tbody');
  if (!filtered.length) {
    tbody.innerHTML = `<tr><td colspan="5" style="text-align:center;padding:40px;color:var(--text3)">No history found</td></tr>`;
    return;
  }

  tbody.innerHTML = filtered.map(h => `
    <tr>
      <td style="color:var(--text3);font-family:var(--font-mono);font-size:12px">${formatDateTime(h.date)}</td>
      <td style="font-weight:600">${escHtml(h.product_name)}</td>
      <td><span class="activity-badge badge-${h.type}">${h.type}</span></td>
      <td style="font-family:var(--font-mono);font-weight:600;color:${isDeduct(h.type) ? 'var(--red)' : h.type === 'adjust' ? 'var(--yellow)' : 'var(--green)'}">
        ${h.type === 'adjust' ? '→' : (isDeduct(h.type) ? '-' : '+')}${h.quantity} ${h.unit}
      </td>
      <td style="color:var(--text3)">${escHtml(h.note || '—')}</td>
    </tr>
  `).join('');
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
function isDeduct(type) { return ['sell', 'remove', 'damage'].includes(type); }

function formatDate(dateStr) {
  const d = new Date(dateStr);
  const now = new Date();
  const diff = (now - d) / 1000;
  if (diff < 60) return 'Just now';
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function formatDateTime(dateStr) {
  const d = new Date(dateStr);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) +
    ' ' + d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
}

function formatCurrency(val) {
  return val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function escHtml(str) {
  return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function emptyState(msg) {
  return `<div class="empty-state">
    <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M9 9h6M9 12h6M9 15h4M4 3h16a1 1 0 011 1v16a1 1 0 01-1 1H4a1 1 0 01-1-1V4a1 1 0 011-1z"/></svg>
    <span>${msg}</span>
  </div>`;
}

let toastTimer;
function showToast(msg, type = 'info') {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.className = `toast ${type}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.add('hidden'), 3200);
}

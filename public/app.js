// StockPilot — single-page web UI for the Agentic Inventory System (vanilla JS, hash routing).
const state = { token: sessionStorage.getItem('token'), user: null, aiMode: '', counts: {} };
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = (n, d = 2) => '$' + Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
const fmtNum = (n) => Number(n || 0).toLocaleString('en-US');
const fmtTime = (iso) => new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
const fmtDate = (d) => new Date(d + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
const shortDate = (d) => new Date(d + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
const todayStr =() => new Date().toISOString().slice(0, 10);
const isManager = () => state.user?.role === 'manager';

// ---------------------------------------------------------------- icons (Lucide-style, inline SVG)
const ICONS = {
  dashboard: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
  package: '<path d="M16.5 9.4 7.55 4.24"/><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><path d="M3.3 7 12 12l8.7-5"/><path d="M12 22V12"/>',
  cart: '<circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"/>',
  truck: '<path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.62l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/>',
  warehouse: '<path d="M22 8.35V20a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8.35A2 2 0 0 1 3.26 6.5l8-3.2a2 2 0 0 1 1.48 0l8 3.2A2 2 0 0 1 22 8.35Z"/><path d="M6 18h12"/><path d="M6 14h12"/><rect width="12" height="12" x="6" y="10"/>',
  activity: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
  sparkles: '<path d="M9.94 15.5A2 2 0 0 0 8.5 14.06l-6.13-1.58a.5.5 0 0 1 0-.96L8.5 9.94A2 2 0 0 0 9.94 8.5l1.58-6.13a.5.5 0 0 1 .96 0L14.06 8.5a2 2 0 0 0 1.44 1.44l6.13 1.58a.5.5 0 0 1 0 .96l-6.13 1.58a2 2 0 0 0-1.44 1.44l-1.58 6.13a.5.5 0 0 1-.96 0z"/><path d="M20 3v4"/><path d="M22 5h-4"/>',
  alert: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  checkCircle: '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
  x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  refresh: '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
  scan: '<path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/><path d="M8 7v10"/><path d="M12 7v10"/><path d="M17 7v10"/>',
  dollar: '<path d="M12 2v20"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  ban: '<circle cx="12" cy="12" r="10"/><path d="m4.9 4.9 14.2 14.2"/>',
  trendDown: '<path d="m22 17-8.5-8.5-5 5L2 7"/><path d="M16 17h6v-6"/>',
  inbox: '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>',
  bot: '<path d="M12 8V4H8"/><rect width="16" height="12" x="4" y="8" rx="2"/><path d="M2 14h2"/><path d="M20 14h2"/><path d="M15 13v2"/><path d="M9 13v2"/>',
  plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
  trash: '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>',
  chevron: '<path d="m9 18 6-6-6-6"/>',
  pin: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
  file: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M16 13H8"/><path d="M16 17H8"/><path d="M10 9H8"/>',
  send: '<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>',
  user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  menu: '<path d="M4 6h16"/><path d="M4 12h16"/><path d="M4 18h16"/>',
  cpu: '<rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/><path d="M15 2v2M15 20v2M2 15h2M2 9h2M20 15h2M20 9h2M9 2v2M9 20v2"/>',
  arrowRight: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
};
const icon = (name, cls = '') => `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name] || ''}</svg>`;
const hydrateIcons = (root = document) => $$('[data-icon]', root).forEach((el) => { el.innerHTML = icon(el.dataset.icon); });
hydrateIcons();

// ---------------------------------------------------------------- api, toasts, modal, buttons
async function api(method, path, body) {
  const res = await fetch(path, {
    method,
    headers: { 'content-type': 'application/json', ...(state.token ? { authorization: 'Bearer ' + state.token } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && path !== '/api/login') { logoutLocal(); throw new Error('Your session has expired. Please sign in again.'); }
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

function toast(msg, isError = false) {
  const el = document.createElement('div');
  el.className = 'toast' + (isError ? ' error' : '');
  el.innerHTML = `<span class="t-ic">${icon(isError ? 'alert' : 'checkCircle')}</span><div>${esc(msg)}</div>`;
  $('#toasts').append(el);
  setTimeout(() => el.remove(), isError ? 6500 : 4000);
}

function confirmDialog({ title, body, ok = 'Confirm', danger = false }) {
  return new Promise((resolve) => {
    const m = $('#modal');
    $('#modal-title').textContent = title;
    $('#modal-body').textContent = body;
    const okBtn = $('#modal-ok');
    okBtn.textContent = ok;
    okBtn.className = 'btn ' + (danger ? 'danger' : 'primary');
    m.hidden = false; okBtn.focus();
    const done = (v) => { m.hidden = true; okBtn.onclick = $('#modal-cancel').onclick = m.onclick = null; document.removeEventListener('keydown', onKey); resolve(v); };
    const onKey = (e) => { if (e.key === 'Escape') done(false); };
    document.addEventListener('keydown', onKey);
    okBtn.onclick = () => done(true);
    $('#modal-cancel').onclick = () => done(false);
    m.onclick = (e) => { if (e.target === m) done(false); };
  });
}

// Runs an async action with the button in a busy state; reports errors as toasts.
async function act(btn, fn, busyText) {
  const html = btn?.innerHTML;
  if (btn) { btn.disabled = true; btn.innerHTML = `<span class="spinner"></span>${busyText ? esc(busyText) : ''}`; }
  try { return await fn(); } catch (e) { toast(e.message, true); } finally { if (btn && btn.isConnected) { btn.disabled = false; btn.innerHTML = html; } }
}

// ---------------------------------------------------------------- shared UI pieces
const ORDER_BADGE = { Sent: 'neutral', Confirmed: 'info', 'In Transit': 'info', Delivered: 'warn', Received: 'warn', Completed: 'good', Cancelled: 'neutral' };
const orderBadge = (o) => `<span class="badge ${ORDER_BADGE[o.status] || 'neutral'}">${esc(o.status === 'Delivered' ? 'At dock' : o.status === 'Received' ? 'Awaiting storage' : o.status)}</span>${o.is_delayed ? ' <span class="badge crit">Delayed</span>' : ''}`;
const stockBadge = (s) => ({ ok: '<span class="badge good">In stock</span>', low: '<span class="badge warn">Low stock</span>', out_of_stock: '<span class="badge crit">Out of stock</span>' }[s]);
const urgencyBadge = (u) => (u === 'high' ? '<span class="badge crit plain">Urgent</span>' : u === 'medium' ? '<span class="badge serious plain">Reorder</span>' : '');
const CAT = { Dairy: ['#e8f1fc', '#1c5cab'], Grains: ['#fdf3dc', '#8a5a00'], Pantry: ['#fdebe3', '#a4441d'], Frozen: ['#e3f6ef', '#0e7a54'], Household: ['#efedfc', '#4b3db0'] };
const prodCell = (name, sku, category, sub) => {
  const [bg, fg] = CAT[category] || ['#eef1f6', '#475569'];
  const initials = name.split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
  return `<div class="prod"><span class="prod-ic" style="background:${bg};color:${fg}">${esc(initials)}</span><div><b>${esc(name)}</b><small>${sku ? `<span class="sku">${esc(sku)}</span> ` : ''}${sub ? esc(sub) : ''}</small></div></div>`;
};
const pageHead = (step, title, sub, actions = '') => `
  <div class="page-head"><div>${step ? `<div class="step-tag">${esc(step)}</div>` : ''}<h1>${title}</h1>${sub ? `<p>${sub}</p>` : ''}</div>
  <div class="actions">${actions}</div></div>`;
const emptyState = (ic, title, text, action = '') => `<div class="empty"><div class="em-ic">${icon(ic)}</div><h3>${esc(title)}</h3><p>${text}</p>${action}</div>`;
const aiPanel = (meta, text, compact = false) => `<div class="ai-panel ${compact ? 'compact' : ''}"><div class="ai-ic">${icon('sparkles', 'sm')}</div><div class="ai-meta">${meta}</div><p>${esc(text)}</p></div>`;
const modeText = (m) => (m || '').replace('llm:', '').replace('rules (fallback)', 'Rules engine (LLM fallback)').replace(/^rules$/, 'Rules engine').replace('manual', 'Manual');

// Chart tooltip: any element with data-tip shows its (pre-escaped) HTML on hover/focus.
const tip = $('#tooltip');
function placeTip(x, y) {
  const r = tip.getBoundingClientRect();
  tip.style.left = Math.min(x + 14, innerWidth - r.width - 8) + 'px';
  tip.style.top = Math.max(8, y - r.height - 12) + 'px';
}
document.addEventListener('mouseover', (e) => { const t = e.target.closest('[data-tip]'); if (t) { tip.innerHTML = t.dataset.tip; tip.hidden = false; } });
document.addEventListener('mousemove', (e) => { if (!tip.hidden) placeTip(e.clientX, e.clientY); });
document.addEventListener('mouseout', (e) => { if (e.target.closest('[data-tip]') && !e.relatedTarget?.closest?.('[data-tip]')) tip.hidden = true; });
document.addEventListener('focusin', (e) => { const t = e.target.closest('[data-tip]'); if (t) { tip.innerHTML = t.dataset.tip; tip.hidden = false; const r = t.getBoundingClientRect(); placeTip(r.left + r.width / 2, r.top); } });
document.addEventListener('focusout', () => (tip.hidden = true));
const tipRows = (title, rows) => esc(`<b>${esc(title)}</b>` + rows.map(([k, v]) => `<div class="row"><span>${esc(k)}</span><span>${esc(v)}</span></div>`).join(''));

// ---------------------------------------------------------------- auth & shell
function logoutLocal() {
  state.token = null; state.user = null; sessionStorage.removeItem('token');
  $('#shell').hidden = true; $('#login').hidden = false;
}

$('#login-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = new FormData(e.target);
  const btn = e.target.querySelector('[type=submit]');
  await act(btn, async () => {
    try {
      const { token } = await api('POST', '/api/login', { username: f.get('username'), password: f.get('password') });
      state.token = token; sessionStorage.setItem('token', token);
      $('#login-error').hidden = true;
      await boot();
    } catch (err) { $('#login-error').textContent = err.message; $('#login-error').hidden = false; }
  });
});
$$('[data-demo]').forEach((b) => b.addEventListener('click', () => {
  const u = b.dataset.demo;
  $('#login-form').username.value = u; $('#login-form').password.value = u + '123';
  $('#login-form').requestSubmit();
}));
$('#logout').addEventListener('click', async () => { try { await api('POST', '/api/logout'); } catch {} logoutLocal(); });
$('#menu').addEventListener('click', () => $('#sidebar').classList.toggle('open'));

const NAV = [
  ['Overview', [['dashboard', 'Dashboard', 'dashboard'], ['inventory', 'Inventory', 'package']]],
  ['Procurement', [['cart', 'Replenishment', 'cart', true], ['orders', 'Order Tracking', 'truck']]],
  ['Warehouse', [['receiving', 'Receiving & Storage', 'warehouse']]],
  ['System', [['activity', 'Activity & Audit', 'activity']]],
];
const TITLES = { dashboard: 'Dashboard', inventory: 'Inventory', cart: 'Replenishment', orders: 'Order Tracking', receiving: 'Receiving & Storage', activity: 'Activity & Audit' };

function renderNav() {
  const c = state.counts;
  const badge = { cart: c.cartItems ? `<span class="count">${c.cartItems}</span>` : '', orders: c.delayed ? `<span class="count alert">${c.delayed}</span>` : '', receiving: c.warehouse ? `<span class="count">${c.warehouse}</span>` : '' };
  $('#nav').innerHTML = NAV.map(([group, items]) => {
    const links = items.filter(([, , , mgr]) => !mgr || isManager());
    return links.length ? `<div class="nav-group">${group}</div>` + links.map(([k, label, ic]) => `<a href="#/${k}" data-k="${k}">${icon(ic)}<span>${label}</span>${badge[k] || ''}</a>`).join('') : '';
  }).join('');
  const page = location.hash.split('/')[1] || 'dashboard';
  $$('#nav a').forEach((a) => a.classList.toggle('active', a.dataset.k === page));
}

async function refreshCounts() {
  try {
    const d = await api('GET', '/api/dashboard');
    const cart = isManager() && d.draftCartId ? await api('GET', '/api/carts/current') : null;
    state.counts = { delayed: d.kpis.delayedOrders, warehouse: d.kpis.awaitingReceipt + d.kpis.awaitingStorage, cartItems: cart?.cart?.items.length || 0 };
    renderNav();
  } catch {}
}

async function boot() {
  if (!state.token) return logoutLocal();
  try {
    const me = await api('GET', '/api/me');
    state.user = me.user; state.aiMode = me.aiMode; state.monitorMinutes = me.monitorMinutes;
  } catch { return logoutLocal(); }
  $('#login').hidden = true; $('#shell').hidden = false;
  $('#who-name').textContent = state.user.full_name;
  $('#who-role').textContent = isManager() ? 'Store Manager' : 'Warehouse Staff';
  $('#avatar').textContent = state.user.full_name.split(' ').map((w) => w[0]).join('');
  $('#today').textContent = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
  const rules = state.aiMode === 'rules';
  $('#side-ai').innerHTML = `<b><span class="dot ${rules ? 'rules' : ''}"></span>AI agent ${rules ? 'active · rules' : 'online'}</b><small>${rules ? 'Deterministic rules engine. Add an API key in .env to enable the LLM.' : esc(modeText(state.aiMode))}</small><small>Monitoring stock ${state.monitorMinutes > 0 ? `every ${state.monitorMinutes} min` : 'on low-stock events'} and after every sale.</small>`;
  renderNav();
  refreshCounts();
  if (!location.hash) location.hash = '#/dashboard'; else render();
}

window.addEventListener('hashchange', render);

async function render() {
  if (!state.user) return;
  const [, page = 'dashboard', id] = location.hash.split('/');
  $$('#nav a').forEach((a) => a.classList.toggle('active', a.dataset.k === page));
  $('#sidebar').classList.remove('open');
  $('#crumbs').innerHTML = `StockPilot ${icon('chevron', 'sm')} <b>${TITLES[page] || 'Dashboard'}</b>${id ? ` ${icon('chevron', 'sm')} <b>PO-${String(id).padStart(4, '0')}</b>` : ''}`;
  const view = $('#view');
  if (!view.dataset.page || view.dataset.page !== page) {
    view.innerHTML = `<div class="skeleton"><div class="sk" style="height:56px;width:40%"></div><div class="sk" style="height:96px"></div><div class="sk" style="height:320px"></div></div>`;
  }
  view.dataset.page = page;
  const views = { dashboard: viewDashboard, inventory: viewInventory, cart: viewCart, orders: viewOrders, receiving: viewReceiving, activity: viewActivity };
  try { await (views[page] || viewDashboard)(view, id ? Number(id) : null); }
  catch (e) { view.innerHTML = `<div class="card">${emptyState('alert', 'Something went wrong', esc(e.message))}</div>`; }
}
const rerender = () => { refreshCounts(); return render(); };

// ---------------------------------------------------------------- dashboard
function coverChart(items) {
  const rows = items.filter((m) => m.days_of_cover !== null).sort((a, b) => a.days_of_cover - b.days_of_cover).slice(0, 8);
  if (!rows.length) return emptyState('checkCircle', 'All products are well stocked', 'No product is close to its reorder point.');
  const max = Math.max(8, Math.ceil(Math.max(...rows.map((r) => Math.max(r.days_of_cover, r.lead_time))) / 4) * 4);
  const pct = (v) => Math.min(100, (v / max) * 100);
  const ticks = [0, 1, 2, 3, 4].map((t) => `<span>${(max / 4) * t}d</span>`).join('');
  return `<div class="legend" style="margin-bottom:10px"><span><i class="sw"></i>Days of stock cover</span><span><i class="tick"></i>Supplier lead time</span></div>` +
    rows.map((m) => `<div class="hbar" tabindex="0" data-tip="${tipRows(m.name, [['Days of cover', m.days_of_cover + ' days'], ['Lead time', m.lead_time + ' days'], ['On hand', fmtNum(m.on_hand) + ' ' + m.unit + 's'], ['Avg demand', m.avg_daily_demand + ' / day'], ['On order', fmtNum(m.on_order)]])}">
      <span class="hbar-label">${m.days_of_cover < m.lead_time ? `<span style="color:var(--crit)" title="Will run out before a new order can arrive">${icon('alert', 'sm')}</span>` : ''}${esc(m.name)}</span>
      <span class="hbar-track"><span class="hbar-fill" style="width:${pct(m.days_of_cover)}%"></span><span class="hbar-mark" style="left:calc(${pct(m.lead_time)}% - 1px)"></span></span>
      <span class="hbar-val">${m.days_of_cover}<small> d</small></span></div>`).join('') +
    `<div class="axis"><span></span><div class="axis-ticks">${ticks}</div><span></span></div>`;
}

function categoryChart(products) {
  const byCat = new Map();
  for (const p of products) {
    const c = byCat.get(p.category) || { value: 0, units: 0, n: 0 };
    c.value += p.on_hand * p.unit_price; c.units += p.on_hand; c.n++;
    byCat.set(p.category, c);
  }
  const rows = [...byCat.entries()].sort((a, b) => b[1].value - a[1].value);
  const max = Math.max(...rows.map(([, c]) => c.value)) || 1;
  return rows.map(([cat, c]) => `<div class="hbar" tabindex="0" data-tip="${tipRows(cat, [['Stock value', money(c.value)], ['Units on hand', fmtNum(c.units)], ['Products', c.n]])}">
      <span class="hbar-label">${esc(cat)}</span>
      <span class="hbar-track"><span class="hbar-fill" style="width:${(c.value / max) * 100}%"></span></span>
      <span class="hbar-val">${money(c.value, 0)}</span></div>`).join('');
}

async function viewDashboard(view) {
  const [d, orders, products] = await Promise.all([api('GET', '/api/dashboard'), api('GET', '/api/orders'), api('GET', '/api/products')]);
  const k = d.kpis;
  const hour = new Date().getHours();
  const greet = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const stage = (s) => orders.filter((o) => o.status === s);
  const pipe = [['Sent', 'Sent to supplier'], ['Confirmed', 'Confirmed'], ['In Transit', 'In transit'], ['Delivered', 'At receiving dock'], ['Received', 'Awaiting storage']]
    .map(([s, label]) => { const list = stage(s); const late = list.filter((o) => o.is_delayed).length; return `<div class="pipe"><b>${list.length}</b><span>${label}</span><small>${late ? `${late} delayed` : ''}</small></div>`; }).join('');
  const reorder = d.attention.filter((m) => m.recommended_qty > 0);

  view.innerHTML = pageHead('Step 1 · Monitor stock', `${greet}, ${esc(state.user.full_name.split(' ')[0])}`,
    'The AI agent continuously checks stock levels, demand and open orders.',
    isManager() ? `${d.draftCartId ? `<a class="btn" href="#/cart">${icon('cart')}Open draft cart</a>` : ''}<button class="btn ai" id="gen">${icon('sparkles')}Run AI analysis</button>` : `<a class="btn primary" href="#/receiving">${icon('warehouse')}Open receiving queue</a>`) + `
    <div class="kpis">
      <div class="kpi"><div class="kpi-icon">${icon('package')}</div><div><div class="kpi-label">Products tracked</div><div class="kpi-value">${k.totalProducts}</div><div class="kpi-sub">${fmtNum(products.reduce((s, p) => s + p.on_hand, 0))} units on hand</div></div></div>
      <div class="kpi"><div class="kpi-icon warn">${icon('trendDown')}</div><div><div class="kpi-label">Low stock</div><div class="kpi-value">${k.lowStock}</div><div class="kpi-sub">at or below threshold</div></div></div>
      <div class="kpi"><div class="kpi-icon crit">${icon('ban')}</div><div><div class="kpi-label">Out of stock</div><div class="kpi-value">${k.outOfStock}</div><div class="kpi-sub ${k.outOfStock ? 'crit' : ''}">${k.outOfStock ? 'losing sales now' : 'none'}</div></div></div>
      <div class="kpi"><div class="kpi-icon ai">${icon('truck')}</div><div><div class="kpi-label">Open purchase orders</div><div class="kpi-value">${k.pendingOrders}</div><div class="kpi-sub ${k.delayedOrders ? 'crit' : ''}">${k.delayedOrders ? `${k.delayedOrders} delayed` : 'all on schedule'}</div></div></div>
      <div class="kpi"><div class="kpi-icon good">${icon('dollar')}</div><div><div class="kpi-label">Inventory value</div><div class="kpi-value">${money(k.inventoryValue, 0)}</div><div class="kpi-sub">at purchase price</div></div></div>
    </div>
    <div class="card"><div class="card-head"><div><h2>${icon('truck')}Order pipeline</h2><p>Purchase orders by stage, from approval to put-away</p></div><a href="#/orders" class="btn ghost sm">View all ${icon('arrowRight', 'sm')}</a></div><div class="pipeline">${pipe}</div></div>
    <div class="grid g-2-1 mb">
      <div class="card"><div class="card-head"><div><h2>Stock cover vs. lead time</h2><p>Products that run out before the lead-time marker cannot be restocked in time</p></div></div><div class="card-body">${coverChart(d.attention)}</div></div>
      <div class="card"><div class="card-head"><div><h2>${icon('alert')}Needs attention</h2></div></div>
        <div>${[
          ...d.delayedOrders.map((o) => `<div class="alert-row"><span class="tl-ic delay">${icon('clock', 'sm')}</span><div><a href="#/orders/${o.po_id}"><b>${o.po_number}</b> is delayed</a><small>${esc(o.supplier_name)} · expected ${fmtDate(o.expected_delivery)}</small></div></div>`),
          k.awaitingReceipt ? `<div class="alert-row"><span class="tl-ic supplier">${icon('inbox', 'sm')}</span><div><a href="#/receiving"><b>${k.awaitingReceipt}</b> delivery waiting at the dock</a><small>Warehouse staff need to check it in</small></div></div>` : '',
          k.awaitingStorage ? `<div class="alert-row"><span class="tl-ic supplier">${icon('pin', 'sm')}</span><div><a href="#/receiving"><b>${k.awaitingStorage}</b> order awaiting put-away</a><small>Confirm storage to update inventory</small></div></div>` : '',
          reorder.length ? `<div class="alert-row"><span class="tl-ic agent">${icon('sparkles', 'sm')}</span><div>${isManager() ? `<a href="#/cart">` : ''}<b>${reorder.length}</b> products need replenishment${isManager() ? '</a>' : ''}<small>${reorder.filter((m) => m.urgency === 'high').length} urgent · run the AI analysis to draft a cart</small></div></div>` : '',
        ].join('') || emptyState('checkCircle', 'All clear', 'Nothing needs your attention right now.')}</div></div>
    </div>
    <div class="card"><div class="card-head"><div><h2>Reorder recommendations</h2><p>Products at or below their reorder point. Suggested quantities cover lead time, 7 days of demand and safety stock.</p></div></div>
        <div class="card-body flush table-wrap">${d.attention.length ? `<table>
          <thead><tr><th>Product</th><th>Supplier</th><th class="num">On hand</th><th class="num">Reorder point</th><th class="num">On order</th><th class="num">Suggested</th><th>Status</th>${isManager() ? '<th></th>' : ''}</tr></thead>
          <tbody>${d.attention.map((m) => `<tr>
            <td>${prodCell(m.name, m.sku, m.category, m.category)}</td>
            <td>${esc(m.supplier_name)}<span class="cell-sub">${m.lead_time}-day lead time</span></td>
            <td class="num"><b>${m.on_hand}</b></td><td class="num">${m.reorder_point}</td><td class="num">${m.on_order || '—'}</td>
            <td class="num">${m.recommended_qty ? `<b>${m.recommended_qty}</b>` : '<span class="muted">—</span>'}</td>
            <td><div class="inline-check">${stockBadge(m.status)}${urgencyBadge(m.urgency)}</div></td>
            ${isManager() ? `<td class="num">${m.recommended_qty ? `<button class="btn sm" data-add="${m.product_id}" data-qty="${m.recommended_qty}">${icon('plus', 'sm')}Add</button>` : '<span class="cell-sub">Covered by open PO</span>'}</td>` : ''}
          </tr>`).join('')}</tbody></table>` : emptyState('checkCircle', 'Nothing to reorder', 'All products are above their reorder points.')}</div></div>
    <div class="grid g-1-1">
        <div class="card"><div class="card-head"><div><h2>Stock value by category</h2><p>On-hand units × purchase price</p></div></div><div class="card-body">${categoryChart(products)}</div></div>
        <div class="card"><div class="card-head"><div><h2>${icon('bot')}AI agent activity</h2></div><a href="#/activity" class="btn ghost sm">All ${icon('arrowRight', 'sm')}</a></div>
          <div class="feed">${d.recentActivity.length ? d.recentActivity.slice(0, 4).map((a) => `<div class="feed-item"><span class="tl-ic agent">${icon('sparkles', 'sm')}</span><div><div class="tl-head"><b>${esc(a.task.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase()))}</b><small>${fmtTime(a.created_at)}</small></div><p>${esc(a.summary)}</p></div></div>`).join('') : emptyState('bot', 'No agent runs yet', 'Run the AI analysis to see the agent at work.')}</div></div>
    </div>`;

  $('#gen')?.addEventListener('click', (e) => act(e.target.closest('button'), async () => {
    await api('POST', '/api/carts/generate');
    toast('The AI agent drafted a new replenishment cart.');
    location.hash = '#/cart';
  }, 'Agent analyzing…'));
  $$('[data-add]').forEach((b) => b.addEventListener('click', () => act(b, async () => {
    await api('POST', '/api/carts/current/items', { product_id: +b.dataset.add, quantity: +b.dataset.qty });
    toast('Added to the draft cart.'); refreshCounts();
    b.outerHTML = `<span class="badge good">In cart</span>`;
  })));
}

// ---------------------------------------------------------------- inventory
async function viewInventory(view) {
  const [products, locations] = await Promise.all([api('GET', '/api/products'), api('GET', '/api/locations')]);
  const filter = sessionStorage.getItem('invFilter') || 'all';
  view.innerHTML = pageHead('Live stock', 'Inventory', `${products.length} products across ${locations.length} storage locations. Use <b>Sell</b> to simulate demand and watch the agent react.`) + `
    <div class="card">
      <div class="card-head">
        <div class="seg" id="seg">${[['all', 'All'], ['reorder', 'Needs reorder'], ['low', 'Low'], ['out_of_stock', 'Out of stock']].map(([k, l]) => `<button data-f="${k}" class="${filter === k ? 'on' : ''}">${l}</button>`).join('')}</div>
        <label class="search">${icon('search', 'sm')}<input id="search" placeholder="Search product, SKU or supplier"></label>
      </div>
      <div class="card-body flush table-wrap"><table>
        <thead><tr><th>Product</th><th>Supplier</th><th>Storage</th><th class="num">On hand</th><th class="num">Threshold</th><th class="num">Avg / day</th><th class="num">Cover</th><th class="num">On order</th><th>Status</th><th>Simulate sale</th></tr></thead>
        <tbody id="rows">${products.map((m) => `<tr data-status="${m.status}" data-reorder="${m.needs_reorder ? 1 : 0}" data-text="${esc((m.name + ' ' + m.sku + ' ' + m.supplier_name + ' ' + m.category).toLowerCase())}">
          <td>${prodCell(m.name, m.sku, m.category, money(m.unit_price) + ' / ' + m.unit)}</td>
          <td>${esc(m.supplier_name)}<span class="cell-sub">${m.lead_time}-day lead time</span></td>
          <td><span class="badge neutral plain">${esc(m.storage_type)}</span><span class="cell-sub">${esc(m.locations)}</span></td>
          <td class="num"><b>${fmtNum(m.on_hand)}</b></td><td class="num">${m.reorder_threshold}</td><td class="num">${m.avg_daily_demand}</td>
          <td class="num">${m.days_of_cover ?? '—'}${m.days_of_cover !== null ? '<small class="muted"> d</small>' : ''}</td><td class="num">${m.on_order || '—'}</td>
          <td>${stockBadge(m.status)}</td>
          <td><div class="scan-input"><input class="qty" type="number" min="1" value="5" aria-label="Quantity sold" data-qty="${m.product_id}"><button class="btn sm" data-sell="${m.product_id}">Sell</button></div></td>
        </tr>`).join('')}</tbody></table>
        <div id="no-rows" hidden>${emptyState('search', 'No matching products', 'Try a different search or filter.')}</div>
      </div>
    </div>
    <div class="card"><div class="card-head"><div><h2>${icon('pin')}Storage locations</h2><p>Capacity in units; locations above 85% are highlighted</p></div></div>
      <div class="card-body flush table-wrap"><table>
        <thead><tr><th>Location</th><th>Zone</th><th class="num">Capacity</th><th class="num">Used</th><th class="num">Free</th><th style="width:30%">Utilisation</th></tr></thead>
        <tbody>${locations.map((l) => { const pct = Math.round((l.used / l.capacity) * 100); return `<tr><td><b>${esc(l.name)}</b></td><td><span class="badge neutral plain">${esc(l.location_type)}</span></td>
          <td class="num">${fmtNum(l.capacity)}</td><td class="num">${fmtNum(l.used)}</td><td class="num">${fmtNum(l.free)}</td>
          <td><div class="meter-row" data-tip="${tipRows(l.name, [['Used', fmtNum(l.used) + ' units'], ['Free', fmtNum(l.free) + ' units'], ['Utilisation', pct + '%']])}"><div class="meter ${pct > 85 ? 'hi' : ''}"><div style="width:${Math.min(pct, 100)}%"></div></div><small>${pct}%</small></div></td></tr>`; }).join('')}</tbody>
      </table></div></div>`;

  const apply = () => {
    const q = $('#search').value.toLowerCase();
    const f = sessionStorage.getItem('invFilter') || 'all';
    let shown = 0;
    $$('#rows tr').forEach((tr) => {
      const ok = tr.dataset.text.includes(q) && (f === 'all' || (f === 'reorder' ? tr.dataset.reorder === '1' : tr.dataset.status === f));
      tr.hidden = !ok; if (ok) shown++;
    });
    $('#no-rows').hidden = shown > 0;
  };
  $('#search').addEventListener('input', apply);
  $$('#seg button').forEach((b) => b.addEventListener('click', () => {
    sessionStorage.setItem('invFilter', b.dataset.f);
    $$('#seg button').forEach((x) => x.classList.toggle('on', x === b)); apply();
  }));
  apply();
  $$('[data-sell]').forEach((b) => b.addEventListener('click', () => act(b, async () => {
    const qty = +$(`[data-qty="${b.dataset.sell}"]`).value;
    const r = await api('POST', '/api/sales', { product_id: +b.dataset.sell, quantity: qty });
    toast(`Recorded a sale of ${qty} units.`);
    if (r.agent) toast(`AI agent detected low stock: ${r.agent.action === 'created_cart' ? 'created a draft cart' : 'added to the draft cart'} for ${r.agent.products.join(', ')}.`);
    rerender();
  })));
}

// ---------------------------------------------------------------- replenishment cart
async function viewCart(view) {
  if (!isManager()) { view.innerHTML = `<div class="card">${emptyState('user', 'Store Manager only', 'Replenishment carts are reviewed and approved by the Store Manager.')}</div>`; return; }
  const { cart } = await api('GET', '/api/carts/current');
  const head = (extra = '') => pageHead('Steps 2–3 · Generate, review & approve', 'Replenishment cart' + extra,
    'The AI agent drafts the order. You review, adjust and approve it. Nothing is ordered without your approval.',
    `<button class="btn ${cart ? '' : 'ai'}" id="regen">${icon(cart ? 'refresh' : 'sparkles')}${cart ? 'Regenerate' : 'Generate with AI'}</button>`);
  if (!cart) {
    view.innerHTML = head() + `<div class="card">${emptyState('cart', 'No draft cart', 'Ask the AI agent to analyze stock levels, demand and open orders and prepare a replenishment cart for your review.',
      `<button class="btn ai" id="gen2">${icon('sparkles')}Run AI analysis</button>`)}</div>`;
  } else {
    const suppliers = new Set(cart.items.map((i) => i.supplier_id)).size;
    const trig = { low_stock: 'Created automatically · low stock detected', scheduled: 'Created automatically · scheduled check' }[cart.trigger_source];
    view.innerHTML = head(` <span class="badge warn" style="vertical-align:middle">Draft #${cart.cart_id}</span>${trig ? ` <span class="badge ai" style="vertical-align:middle">${trig}</span>` : ''}`) +
      aiPanel(`AI agent recommendation · ${esc(modeText(cart.ai_mode))} · ${fmtTime(cart.created_at)}`, cart.summary) + `
      <div class="card">
        ${cart.items.length ? `<div class="card-body flush table-wrap"><table>
          <thead><tr><th>Product</th><th>Supplier</th><th class="num">AI suggested</th><th class="num">Order qty</th><th class="num">Unit price</th><th class="num">Subtotal</th><th>Why the agent recommends it</th><th></th></tr></thead>
          <tbody>${cart.items.map((i) => `<tr>
            <td>${prodCell(i.name, i.sku, null, '')}</td><td>${esc(i.supplier_name)}</td>
            <td class="num">${i.recommended_qty || '<span class="muted">manual</span>'}</td>
            <td class="num"><input class="qty" type="number" min="1" value="${i.quantity}" aria-label="Order quantity for ${esc(i.name)}" data-item="${i.cart_item_id}" data-orig="${i.quantity}" data-rec="${i.recommended_qty}" data-price="${i.unit_price}"><span class="cell-sub diff-up" data-diff="${i.cart_item_id}"></span></td>
            <td class="num">${money(i.unit_price)}</td><td class="num"><b data-sub="${i.cart_item_id}">${money(i.subtotal)}</b></td>
            <td><div class="reason">${esc(i.reason)}</div></td>
            <td class="num"><button class="icon-btn" style="color:var(--muted)" data-remove="${i.cart_item_id}" title="Remove from cart" aria-label="Remove">${icon('trash', 'sm')}</button></td></tr>`).join('')}</tbody>
        </table></div>
        <div class="total-bar">
          <div class="sum"><div><span>Line items</span><b>${cart.items.length}</b></div><div><span>Units</span><b id="units">${fmtNum(cart.items.reduce((s, i) => s + i.quantity, 0))}</b></div><div><span>Purchase orders</span><b>${suppliers}</b></div><div><span>Order total</span><b id="total">${money(cart.total)}</b></div></div>
          <div class="actions"><button class="btn danger" id="reject">${icon('x', 'sm')}Reject</button><button class="btn" id="save">Save changes</button><button class="btn primary" id="approve">${icon('send', 'sm')}Approve &amp; place orders</button></div>
        </div>` : emptyState('cart', 'This cart is empty', 'Add products from the dashboard, or regenerate the cart.')}
      </div>`;
  }

  const recalc = () => {
    let total = 0, units = 0;
    $$('[data-item]').forEach((inp) => {
      const q = +inp.value || 0, s = q * +inp.dataset.price, rec = +inp.dataset.rec;
      total += s; units += q;
      $(`[data-sub="${inp.dataset.item}"]`).textContent = money(s);
      $(`[data-diff="${inp.dataset.item}"]`).textContent = rec && q !== rec ? `${q > rec ? '+' : ''}${q - rec} vs AI` : '';
    });
    if ($('#total')) { $('#total').textContent = money(total); $('#units').textContent = fmtNum(units); }
  };
  const saveChanges = async () => {
    for (const inp of $$('[data-item]')) {
      if (inp.value !== inp.dataset.orig) await api('PUT', `/api/carts/${cart.cart_id}/items/${inp.dataset.item}`, { quantity: +inp.value });
    }
  };
  $$('[data-item]').forEach((i) => i.addEventListener('input', recalc)); recalc();
  const generate = (e) => act(e.target.closest('button'), async () => { await api('POST', '/api/carts/generate'); toast('The AI agent drafted a new cart.'); rerender(); }, 'Agent analyzing…');
  $('#gen2')?.addEventListener('click', generate);
  $('#regen').addEventListener('click', async (e) => {
    if (cart && !(await confirmDialog({ title: 'Regenerate the cart?', body: 'The AI agent will re-analyze inventory and replace this draft, including any edits you have made.', ok: 'Regenerate' }))) return;
    generate(e);
  });
  $('#save')?.addEventListener('click', (e) => act(e.target.closest('button'), async () => { await saveChanges(); toast('Quantities saved.'); rerender(); }));
  $('#reject')?.addEventListener('click', async (e) => {
    if (!(await confirmDialog({ title: 'Reject this cart?', body: 'No purchase orders will be created. You can generate a new cart at any time.', ok: 'Reject cart', danger: true }))) return;
    act(e.target.closest('button'), async () => { await api('POST', `/api/carts/${cart.cart_id}/reject`); toast('Cart rejected.'); rerender(); });
  });
  $('#approve')?.addEventListener('click', async (e) => {
    const n = new Set(cart.items.map((i) => i.supplier_id)).size;
    if (!(await confirmDialog({ title: 'Approve and place orders?', body: `This creates ${n} purchase order${n > 1 ? 's' : ''} totalling ${$('#total').textContent} and sends them to the suppliers.`, ok: 'Approve & send' }))) return;
    act(e.target.closest('button'), async () => {
      await saveChanges();
      const r = await api('POST', `/api/carts/${cart.cart_id}/approve`);
      toast(`Approved. Sent ${r.orders.map((o) => o.po_number).join(', ')} to suppliers.`);
      refreshCounts();
      location.hash = `#/orders/${r.orders[0].po_id}`;
    }, 'Placing orders…');
  });
  $$('[data-remove]').forEach((b) => b.addEventListener('click', () => act(b, async () => { await api('DELETE', `/api/carts/${cart.cart_id}/items/${b.dataset.remove}`); rerender(); })));
}

// ---------------------------------------------------------------- orders
const FLOW = [['Sent', 'Sent'], ['Confirmed', 'Confirmed'], ['In Transit', 'In transit'], ['Delivered', 'Delivered'], ['Received', 'Received'], ['Completed', 'Stored']];
function stepper(po) {
  const cur = FLOW.findIndex(([s]) => s === po.status);
  return `<div class="stepper">${FLOW.map(([, label], i) => {
    const done = po.status === 'Completed' ? i <= cur : i < cur;
    const cls = po.status === 'Cancelled' ? '' : done ? 'done' : i === cur ? `now ${po.is_delayed ? 'delayed' : ''}` : '';
    return `<div class="stp ${cls}"><span class="c">${done ? icon('check', 'sm') : i + 1}</span>${label}</div>`;
  }).join('')}</div>`;
}

async function viewOrders(view, id) {
  const orders = await api('GET', '/api/orders');
  const filter = sessionStorage.getItem('ordFilter') || 'open';
  const visible = orders.filter((o) => filter === 'all' || (filter === 'open' ? !['Completed', 'Cancelled'].includes(o.status) : filter === 'delayed' ? o.is_delayed : ['Completed', 'Cancelled'].includes(o.status)));
  const selected = id || visible[0]?.po_id || orders[0]?.po_id;
  const po = selected ? await api('GET', `/api/orders/${selected}`) : null;
  view.innerHTML = pageHead('Steps 4–5 · Place & track orders', 'Order tracking', 'Purchase orders sent to suppliers. The AI agent summarizes updates and flags delays.') + `
    <div class="grid g-list-detail">
      <div class="card">
        <div class="card-head"><div class="seg" id="oseg">${[['open', 'Open'], ['delayed', 'Delayed'], ['closed', 'Closed'], ['all', 'All']].map(([k, l]) => `<button data-f="${k}" class="${filter === k ? 'on' : ''}">${l}</button>`).join('')}</div><span class="muted">${visible.length} orders</span></div>
        <div class="card-body flush table-wrap">${visible.length ? `<table>
          <thead><tr><th>PO</th><th>Supplier</th><th>Expected</th><th class="num">Total</th><th>Status</th></tr></thead>
          <tbody>${visible.map((o) => `<tr class="clickable ${o.po_id === selected ? 'selected' : ''}" data-po="${o.po_id}" tabindex="0">
            <td style="white-space:nowrap"><b>${o.po_number}</b><span class="cell-sub">${shortDate(o.order_date)}</span></td><td>${esc(o.supplier_name)}<span class="cell-sub">${o.line_count} line${o.line_count > 1 ? 's' : ''}</span></td>
            <td style="white-space:nowrap">${shortDate(o.expected_delivery)}</td><td class="num">${money(o.total_amount)}</td><td><div class="inline-check">${orderBadge(o)}</div></td></tr>`).join('')}</tbody>
        </table>` : emptyState('file', 'No orders here', 'Approved replenishment carts create purchase orders.')}</div>
      </div>
      <div>${po ? orderDetail(po) : ''}</div>
    </div>`;
  $$('#oseg button').forEach((b) => b.addEventListener('click', () => { sessionStorage.setItem('ordFilter', b.dataset.f); location.hash = '#/orders'; render(); }));
  $$('[data-po]').forEach((tr) => {
    tr.addEventListener('click', () => (location.hash = `#/orders/${tr.dataset.po}`));
    tr.addEventListener('keydown', (e) => { if (e.key === 'Enter') location.hash = `#/orders/${tr.dataset.po}`; });
  });
  if (!po) return;
  $('#sim')?.addEventListener('click', (e) => act(e.target.closest('button'), async () => { const o = await api('POST', `/api/orders/${po.po_id}/simulate`, {}); toast(`Supplier email received. ${o.ai_summary}`); rerender(); }, 'Agent reading…'));
  $('#simdelay')?.addEventListener('click', (e) => act(e.target.closest('button'), async () => { const o = await api('POST', `/api/orders/${po.po_id}/simulate`, { forceDelay: true }); toast(`Delay email received. ${o.ai_summary}`, true); rerender(); }, 'Agent reading…'));
  $('#interpret')?.addEventListener('click', (e) => act(e.target.closest('button'), async () => {
    const r = await api('POST', `/api/orders/${po.po_id}/supplier-message`, { message: $('#supmsg').value });
    const i = r.interpretation;
    toast(`AI agent: ${i.summary} Status ${i.applied_status}, ETA ${i.applied_eta}${i.delayed ? ', flagged as delayed' : ''}.`, i.delayed);
    rerender();
  }, 'Agent reading…'));
  $('#summ')?.addEventListener('click', (e) => act(e.target.closest('button'), async () => { await api('POST', `/api/orders/${po.po_id}/summarize`); rerender(); }, 'Summarizing…'));
  $('#cancel')?.addEventListener('click', async (e) => {
    if (!(await confirmDialog({ title: `Cancel ${po.po_number}?`, body: `The order to ${po.supplier_name} will be cancelled and its stock no longer counted as on order.`, ok: 'Cancel order', danger: true }))) return;
    act(e.target.closest('button'), async () => { await api('POST', `/api/orders/${po.po_id}/cancel`); toast(`${po.po_number} cancelled.`); rerender(); });
  });
}

const emailCard = (label, subject, body, ic, open = false) => `<details class="email mb" ${open ? 'open' : ''}>
  <summary><span class="tl-ic agent" style="width:26px;height:26px">${icon(ic, 'sm')}</span><div><small>${esc(label)}</small><b>${esc(subject)}</b></div></summary>
  <pre>${esc(body)}</pre></details>`;

function orderDetail(po) {
  const canSim = ['Sent', 'Confirmed', 'In Transit'].includes(po.status);
  const evIcon = (e) => (e.source === 'supplier' && /delay/i.test(e.message) ? ['delay', 'clock'] : e.source === 'supplier' ? ['supplier', 'truck'] : e.source === 'agent' ? ['agent', 'sparkles'] : e.source === 'user' ? ['user', 'user'] : ['', 'file']);
  return `<div class="card">
    <div class="card-head"><div><div class="detail-title"><h2 style="font-size:18px">${po.po_number}</h2>${orderBadge(po)}</div><p>${esc(po.supplier_name)} · ${esc(po.contact_info)}</p></div>
      <div class="actions">${isManager() && ['Sent', 'Confirmed'].includes(po.status) ? `<button class="btn ghost sm danger" id="cancel">Cancel order</button>` : ''}</div></div>
    <div class="facts">
      <div><span>Ordered</span><b>${fmtDate(po.order_date)}</b></div>
      <div><span>Expected</span><b class="${po.is_delayed ? 'late' : ''}">${fmtDate(po.expected_delivery)}</b></div>
      <div><span>Total</span><b>${money(po.total_amount)}</b></div>
      <div><span>Approved by</span><b>${esc(po.created_by_name || '—')}</b></div>
    </div>
    <div class="card-body">
      ${stepper(po)}
      <div class="actions" style="margin:18px 0 16px">
        <button class="btn ai sm" id="summ">${icon('sparkles', 'sm')}AI summary</button>
        ${canSim ? `<button class="btn sm" id="sim">${icon('truck', 'sm')}Simulate supplier email</button><button class="btn sm" id="simdelay">${icon('clock', 'sm')}Simulate delay email</button>` : ''}
        ${['Delivered', 'Received'].includes(po.status) ? `<a class="btn primary sm" href="#/receiving/${po.po_id}">${icon('warehouse', 'sm')}${po.status === 'Delivered' ? 'Receive delivery' : 'Confirm storage'}</a>` : ''}
      </div>
      ${po.ai_summary ? `<div class="mb">${aiPanel('AI agent summary', po.ai_summary, true)}</div>` : ''}
      ${canSim ? `<div class="section-title">Supplier inbox</div>
      <div class="inbox mb">
        <textarea id="supmsg" rows="3" placeholder="Paste an email or message from ${esc(po.supplier_name)}, e.g. &quot;We confirm ${po.po_number}; delivery moved to Friday due to a carrier delay.&quot;"></textarea>
        <div class="actions" style="justify-content:space-between"><small class="muted">The AI agent reads the message, extracts status, ETA and delays, and updates the order.</small><button class="btn ai sm" id="interpret">${icon('sparkles', 'sm')}Let AI interpret</button></div>
      </div>` : ''}
      ${po.po_email_body ? emailCard('Purchase order email · written by AI agent · sent (simulated)', po.po_email_subject, po.po_email_body, 'send') : ''}
      ${po.claim_body ? emailCard('Discrepancy claim · drafted by AI agent', po.claim_subject, po.claim_body, 'alert', true) : ''}
      <div class="section-title">Line items</div>
      <div class="table-wrap mb" style="border:1px solid var(--border);border-radius:10px"><table>
        <thead><tr><th>Product</th><th class="num">Ordered</th><th class="num">Received</th><th class="num">Subtotal</th><th>Stored in</th></tr></thead>
        <tbody>${po.items.map((i) => `<tr><td><b>${esc(i.name)}</b><span class="cell-sub"><span class="sku">${esc(i.sku)}</span></span></td><td class="num">${i.quantity_ordered}</td>
          <td class="num">${i.quantity_received ?? '—'}${i.quantity_damaged ? `<span class="cell-sub" style="color:var(--crit-ink)">${i.quantity_damaged} damaged</span>` : ''}</td>
          <td class="num">${money(i.quantity_ordered * i.unit_price)}</td><td>${i.storage_location_name ? esc(i.storage_location_name) : '<span class="muted">—</span>'}</td></tr>`).join('')}</tbody></table></div>
      <div class="section-title">Timeline</div>
      <ul class="timeline">${po.events.slice().reverse().map((e) => { const [cls, ic] = evIcon(e); return `<li><span class="tl-ic ${cls}">${icon(ic, 'sm')}</span><div><div class="tl-head"><b>${esc(e.status)}</b><small>${fmtTime(e.created_at)} · ${esc(e.source)}</small></div><p>${esc(e.message)}</p></div></li>`; }).join('')}</ul>
    </div></div>`;
}

// ---------------------------------------------------------------- receiving & storage
async function viewReceiving(view, id) {
  const [orders, locations] = await Promise.all([api('GET', '/api/orders'), api('GET', '/api/locations')]);
  const queue = orders.filter((o) => ['Delivered', 'Received'].includes(o.status));
  const selected = id || queue[0]?.po_id;
  const po = selected ? await api('GET', `/api/orders/${selected}`) : null;
  view.innerHTML = pageHead('Steps 6–9 · Receive, assign, confirm, update', 'Receiving & storage', 'Check deliveries in, follow the AI put-away recommendations, and scan to confirm. Inventory updates on confirmation.') + `
    <div class="card"><div class="card-head"><div><h2>${icon('inbox')}Work queue</h2><p>${queue.length ? `${queue.length} order${queue.length > 1 ? 's need' : ' needs'} warehouse action` : 'Nothing waiting'}</p></div></div>
      <div class="card-body">${queue.length ? `<div class="queue">${queue.map((o) => `<a class="qcard ${o.po_id === selected ? 'on' : ''}" href="#/receiving/${o.po_id}">
        <div class="top"><b>${o.po_number}</b><span class="badge ${o.status === 'Delivered' ? 'warn' : 'info'}">${o.status === 'Delivered' ? 'To receive' : 'To store'}</span></div>
        <small>${esc(o.supplier_name)} · ${o.line_count} line${o.line_count > 1 ? 's' : ''} · ${money(o.total_amount)}</small></a>`).join('')}</div>`
      : emptyState('inbox', 'The dock is clear', 'Deliveries appear here when a supplier marks an order as delivered. On Order Tracking, use <b>Simulate supplier update</b> to move an order along.')}</div></div>
    ${po ? (po.status === 'Delivered' ? receiveForm(po) : po.status === 'Received' ? storageForm(po, locations) : `<div class="card">${emptyState('checkCircle', `${po.po_number} is ${po.status}`, 'No warehouse action is needed for this order.')}</div>`) : ''}`;
  if (!po) return;

  if (po.status === 'Delivered') {
    const update = () => $$('[data-recv]').forEach((inp) => {
      const id = inp.dataset.recv, ordered = +inp.dataset.ordered;
      const rec = +inp.value || 0, dmg = +$(`[data-dmg="${id}"]`).value || 0, diff = rec + dmg - ordered;
      const out = [];
      if (dmg) out.push(`<span class="badge serious">${dmg} damaged</span>`);
      if (diff < 0) out.push(`<span class="badge crit">Short ${-diff}</span>`);
      if (diff > 0) out.push(`<span class="badge warn">Over ${diff}</span>`);
      if (!out.length) out.push('<span class="badge good">Matches PO</span>');
      $(`[data-check="${id}"]`).innerHTML = out.join('');
    });
    $$('[data-recv],[data-dmg]').forEach((i) => i.addEventListener('input', update)); update();
    $('#receive').addEventListener('click', (e) => act(e.target.closest('button'), async () => {
      const items = po.items.map((i) => ({ item_id: i.item_id, quantity_received: +$(`[data-recv="${i.item_id}"]`).value,
        quantity_damaged: +$(`[data-dmg="${i.item_id}"]`).value, note: $(`[data-note="${i.item_id}"]`).value }));
      const r = await api('POST', `/api/orders/${po.po_id}/receive`, { items });
      toast(r.discrepancy, /Discrepanc/.test(r.discrepancy)); rerender();
    }, 'Recording…'));
  } else if (po.status === 'Received') {
    $('#rerec')?.addEventListener('click', (e) => act(e.target.closest('button'), async () => { await api('POST', `/api/orders/${po.po_id}/recommend-storage`); rerender(); }, 'Thinking…'));
    $$('[data-confirm]').forEach((b) => b.addEventListener('click', () => act(b, async () => {
      const id = b.dataset.confirm;
      const r = await api('POST', `/api/orders/${po.po_id}/items/${id}/confirm-storage`, { location_id: +$(`[data-loc="${id}"]`).value, scanned_sku: $(`[data-scan="${id}"]`).value });
      toast(r.status === 'Completed' ? `${po.po_number} is complete and inventory is updated.` : 'Storage confirmed. Inventory updated.');
      rerender();
    })));
    $$('[data-fill]').forEach((b) => b.addEventListener('click', () => { const inp = $(`[data-scan="${b.dataset.fill}"]`); inp.value = b.dataset.sku; inp.focus(); }));
    $$('[data-scan]').forEach((inp) => inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') $(`[data-confirm="${inp.dataset.scan}"]`).click(); }));
  }
}

function receiveForm(po) {
  return `<div class="card">
    <div class="card-head"><div><h2>${icon('inbox')}Receive delivery · ${po.po_number}</h2><p>${esc(po.supplier_name)} · Step 6: record what physically arrived. Enter good units under Received and broken units under Damaged.</p></div></div>
    <div class="card-body flush table-wrap"><table><thead><tr><th>Product</th><th class="num">Ordered</th><th class="num">Received (good)</th><th class="num">Damaged</th><th>Note</th><th>Check</th></tr></thead>
    <tbody>${po.items.map((i) => `<tr><td>${prodCell(i.name, i.sku, null, i.storage_type)}</td><td class="num"><b>${i.quantity_ordered}</b></td>
      <td class="num"><input class="qty" type="number" min="0" value="${i.quantity_ordered}" aria-label="Received" data-recv="${i.item_id}" data-ordered="${i.quantity_ordered}"></td>
      <td class="num"><input class="qty" type="number" min="0" value="0" aria-label="Damaged" data-dmg="${i.item_id}"></td>
      <td><input data-note="${i.item_id}" placeholder="Optional note" style="width:100%;min-width:140px"></td><td><div class="inline-check" data-check="${i.item_id}"></div></td></tr>`).join('')}</tbody></table></div>
    <div class="total-bar"><span class="text-2">On confirmation the AI agent compares against the PO and recommends storage locations.</span><button class="btn primary" id="receive">${icon('check', 'sm')}Confirm receipt</button></div>
  </div>`;
}

function storageForm(po, locations) {
  const done = po.items.filter((i) => i.storage_confirmed).length;
  return `<div class="card">
    <div class="card-head"><div><h2>${icon('pin')}Put-away · ${po.po_number}</h2><p>Steps 7–9: the AI agent recommends a location for each line. Scan the barcode (or click the scan icon), then confirm.</p></div>
      <div class="actions"><span class="badge info plain">${done} / ${po.items.length} stored</span><button class="btn sm" id="rerec">${icon('sparkles', 'sm')}Re-run AI</button></div></div>
    <div class="card-body flush table-wrap"><table><thead><tr><th>Product</th><th class="num">Qty</th><th>AI recommendation</th><th>Location</th><th>Barcode</th><th></th></tr></thead>
    <tbody>${po.items.map((i) => i.storage_confirmed
      ? `<tr><td>${prodCell(i.name, i.sku, null, i.storage_type)}</td><td class="num">${i.quantity_received}</td><td colspan="4">${i.quantity_received ? `<span class="badge good">Stored in ${esc(i.storage_location_name)}</span>` : '<span class="badge neutral">Nothing to store</span>'}</td></tr>`
      : `<tr><td>${prodCell(i.name, i.sku, null, i.storage_type)}</td><td class="num"><b>${i.quantity_received}</b></td>
        <td><div style="display:flex;gap:8px;align-items:flex-start"><span class="tl-ic agent" style="width:26px;height:26px;flex:none">${icon('sparkles', 'sm')}</span><div><b>${esc(i.recommended_location_name || '—')}</b><div class="reason">${esc(i.recommendation_reason || '')}</div></div></div></td>
        <td><select data-loc="${i.item_id}" aria-label="Storage location">${locations.filter((l) => l.location_type === i.storage_type).map((l) => `<option value="${l.location_id}" ${l.location_id === i.recommended_location_id ? 'selected' : ''}>${esc(l.name)} · ${l.free} free</option>`).join('')}</select></td>
        <td><div class="scan-input"><input data-scan="${i.item_id}" placeholder="Scan SKU" aria-label="Scanned barcode"><button class="icon-btn" data-fill="${i.item_id}" data-sku="${esc(i.sku)}" title="Simulate barcode scan" aria-label="Simulate barcode scan">${icon('scan', 'sm')}</button></div></td>
        <td class="num"><button class="btn primary sm" data-confirm="${i.item_id}">${icon('check', 'sm')}Confirm</button></td></tr>`).join('')}</tbody></table></div>
  </div>`;
}

// ---------------------------------------------------------------- activity
async function viewActivity(view) {
  const [log, txns] = await Promise.all([api('GET', '/api/agent-log'), api('GET', '/api/transactions')]);
  const tab = sessionStorage.getItem('actTab') || 'agent';
  view.innerHTML = pageHead('Audit trail', 'Activity & audit', 'Every AI agent decision and every inventory movement, with who did it and when.') + `
    <div class="card">
      <div class="card-head"><div class="seg" id="tabs"><button data-t="agent" class="${tab === 'agent' ? 'on' : ''}">AI agent log (${log.length})</button><button data-t="txn" class="${tab === 'txn' ? 'on' : ''}">Inventory ledger (${txns.length})</button></div></div>
      <div class="card-body flush table-wrap" ${tab === 'agent' ? '' : 'hidden'} id="t-agent">${log.length ? `<table><thead><tr><th>When</th><th>Task</th><th>Engine</th><th>Output</th></tr></thead>
        <tbody>${log.map((a) => `<tr><td style="white-space:nowrap">${fmtTime(a.created_at)}</td><td><b>${esc(a.task.replace(/_/g, ' '))}</b></td><td><span class="badge ai plain">${esc(modeText(a.mode))}</span></td><td><div class="reason" style="max-width:640px">${esc(a.summary)}</div></td></tr>`).join('')}</tbody></table>`
        : emptyState('bot', 'No agent activity yet', 'Agent runs appear here with the engine that produced them.')}</div>
      <div class="card-body flush table-wrap" ${tab === 'txn' ? '' : 'hidden'} id="t-txn"><table><thead><tr><th>When</th><th>Type</th><th>Product</th><th class="num">Qty</th><th>Location</th><th>Reference</th><th>User</th></tr></thead>
        <tbody>${txns.map((t) => `<tr><td style="white-space:nowrap">${fmtTime(t.created_at)}</td><td>${t.txn_type === 'receipt' ? '<span class="badge good">Receipt</span>' : `<span class="badge neutral">${esc(t.txn_type[0].toUpperCase() + t.txn_type.slice(1))}</span>`}</td>
          <td><b>${esc(t.product_name)}</b><span class="cell-sub"><span class="sku">${esc(t.sku)}</span></span></td><td class="num" style="font-weight:600;color:${t.quantity > 0 ? 'var(--good-ink)' : 'var(--text)'}">${t.quantity > 0 ? '+' : ''}${t.quantity}</td>
          <td>${esc(t.location_name || '—')}</td><td>${esc(t.reference || '')}</td><td>${esc(t.user_name || 'System')}</td></tr>`).join('')}</tbody></table></div>
    </div>
    ${isManager() ? `<div class="card"><div class="card-head"><div><h2>Demo data</h2><p>Restore the original seed data: products, orders and history.</p></div><button class="btn danger" id="reset">${icon('refresh', 'sm')}Reset demo data</button></div></div>` : ''}`;
  $$('#tabs button').forEach((b) => b.addEventListener('click', () => {
    sessionStorage.setItem('actTab', b.dataset.t);
    $$('#tabs button').forEach((x) => x.classList.toggle('on', x === b));
    $('#t-agent').hidden = b.dataset.t !== 'agent'; $('#t-txn').hidden = b.dataset.t !== 'txn';
  }));
  $('#reset')?.addEventListener('click', async (e) => {
    if (!(await confirmDialog({ title: 'Reset all demo data?', body: 'All carts, orders, receipts and sales you created will be deleted and the original seed data restored.', ok: 'Reset data', danger: true }))) return;
    act(e.target.closest('button'), async () => { await api('POST', '/api/admin/reset'); toast('Demo data restored.'); location.hash = '#/dashboard'; rerender(); });
  });
}

boot();

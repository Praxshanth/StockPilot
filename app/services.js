// Business logic and validation rules. Route handlers call these; these call the db and the agent.
import { all, one, run, transaction, today, addDays, nowISO } from './db.js';
import * as agent from './agent.js';

export class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

const poNumber = (id) => `PO-${String(id).padStart(4, '0')}`;
const round2 = (n) => Math.round(n * 100) / 100;

function requireInt(value, name, { min = 0, max = 1_000_000 } = {}) {
  const n = Number(value);
  if (!Number.isInteger(n) || n < min || n > max) throw new HttpError(400, `${name} must be a whole number between ${min} and ${max}`);
  return n;
}

// ---------------------------------------------------------------------------
// Dashboard & reference data
// ---------------------------------------------------------------------------
export function getDashboard() {
  const metrics = agent.computeStockMetrics();
  const orders = listOrders();
  const open = orders.filter((o) => !['Completed', 'Cancelled'].includes(o.status));
  const draft = one("SELECT cart_id FROM replenishment_cart WHERE status = 'Draft' ORDER BY cart_id DESC LIMIT 1");
  return {
    kpis: {
      totalProducts: metrics.length,
      lowStock: metrics.filter((m) => m.status === 'low').length,
      outOfStock: metrics.filter((m) => m.status === 'out_of_stock').length,
      pendingOrders: open.length,
      delayedOrders: open.filter((o) => o.is_delayed).length,
      awaitingReceipt: orders.filter((o) => o.status === 'Delivered').length,
      awaitingStorage: orders.filter((o) => o.status === 'Received').length,
      inventoryValue: round2(metrics.reduce((s, m) => s + m.on_hand * m.unit_price, 0)),
    },
    attention: metrics.filter((m) => m.status !== 'ok' || m.needs_reorder)
      .sort((a, b) => ['high', 'medium', 'none'].indexOf(a.urgency) - ['high', 'medium', 'none'].indexOf(b.urgency)),
    delayedOrders: open.filter((o) => o.is_delayed),
    recentActivity: agent.lastAgentActivity(6),
    draftCartId: draft?.cart_id ?? null,
  };
}

export const listProducts = () => agent.computeStockMetrics();
export const listSuppliers = () => all('SELECT * FROM supplier ORDER BY name');
export const listLocations = () => agent.locationUsage();
export const listTransactions = () => all(`
  SELECT t.*, p.name AS product_name, p.sku, sl.name AS location_name, u.full_name AS user_name
  FROM inventory_transaction t JOIN product p ON p.product_id = t.product_id
  LEFT JOIN storage_location sl ON sl.location_id = t.location_id
  LEFT JOIN app_user u ON u.user_id = t.user_id
  ORDER BY t.txn_id DESC LIMIT 150`);
export const listAgentLog = () => agent.lastAgentActivity(100);

// Simulated point-of-sale: depletes stock; the monitoring agent then reacts to any new low-stock item.
export async function recordSale(body, user) {
  const product = one('SELECT * FROM product WHERE product_id = ?', requireInt(body.product_id, 'product_id', { min: 1 }));
  if (!product) throw new HttpError(404, 'Product not found');
  let qty = requireInt(body.quantity, 'quantity', { min: 1, max: 10000 });
  const rows = all('SELECT * FROM inventory WHERE product_id = ? AND quantity_on_hand > 0 ORDER BY quantity_on_hand DESC', product.product_id);
  const available = rows.reduce((s, r) => s + r.quantity_on_hand, 0);
  if (qty > available) throw new HttpError(409, `Only ${available} ${product.unit}(s) of ${product.name} in stock`);
  transaction(() => {
    for (const r of rows) {
      if (!qty) break;
      const take = Math.min(qty, r.quantity_on_hand);
      run('UPDATE inventory SET quantity_on_hand = quantity_on_hand - ?, last_updated = ? WHERE inventory_id = ?', take, nowISO(), r.inventory_id);
      run(`INSERT INTO inventory_transaction (product_id, location_id, txn_type, quantity, reference, user_id, created_at)
           VALUES (?,?,?,?,?,?,?)`, product.product_id, r.storage_location_id, 'sale', -take, 'Simulated sale', user.user_id, nowISO());
      qty -= take;
    }
  });
  return { ok: true, agent: await autoMonitor('low_stock') };
}

// ---------------------------------------------------------------------------
// Autonomous monitoring (steps 1-2): triggered by low stock after a sale, or periodically by the scheduler.
// Creates a draft cart if none exists; otherwise adds newly needed products to the existing draft
// so the manager's edits are never overwritten.
// ---------------------------------------------------------------------------
export async function autoMonitor(trigger) {
  const metrics = agent.computeStockMetrics();
  const draft = one("SELECT * FROM replenishment_cart WHERE status = 'Draft' ORDER BY cart_id DESC LIMIT 1");
  const inDraft = new Set(draft ? all('SELECT product_id FROM cart_item WHERE cart_id = ?', draft.cart_id).map((r) => r.product_id) : []);
  const missing = metrics.filter((m) => m.recommended_qty > 0 && !inDraft.has(m.product_id));
  const label = trigger === 'scheduled' ? 'Scheduled check' : 'Low-stock trigger';
  if (!missing.length) {
    if (trigger === 'scheduled') agent.logMonitor('rules', `${label}: no new replenishment needed.`);
    return null;
  }
  if (!draft) {
    const cart = await generateCart(trigger);
    return { action: 'created_cart', cart_id: cart.cart_id, products: cart.items.map((i) => i.name) };
  }
  transaction(() => {
    for (const m of missing) {
      run(`INSERT INTO cart_item (cart_id, product_id, recommended_qty, quantity, unit_price, reason) VALUES (?,?,?,?,?,?)`,
        draft.cart_id, m.product_id, m.recommended_qty, m.recommended_qty, m.unit_price, `Auto-added by monitoring agent (${label.toLowerCase()}): ${agent.ruleReason(m)}`);
    }
  });
  agent.logMonitor('rules', `${label}: added ${missing.map((m) => m.name).join(', ')} to draft cart #${draft.cart_id}.`);
  return { action: 'added_to_cart', cart_id: draft.cart_id, products: missing.map((m) => m.name) };
}

// ---------------------------------------------------------------------------
// Replenishment cart (steps 2-3)
// ---------------------------------------------------------------------------
export async function generateCart(trigger = 'manual') {
  const result = await agent.generateReplenishmentCart();
  const prices = new Map(result.metrics.map((m) => [m.product_id, m]));
  const cartId = transaction(() => {
    run("UPDATE replenishment_cart SET status = 'Superseded' WHERE status = 'Draft'");
    const { lastInsertRowid } = run('INSERT INTO replenishment_cart (status, summary, ai_mode, trigger_source, created_at) VALUES (?,?,?,?,?)',
      'Draft', result.summary, result.mode, trigger, nowISO());
    for (const it of result.items) {
      const m = prices.get(it.product_id);
      run(`INSERT INTO cart_item (cart_id, product_id, recommended_qty, quantity, unit_price, reason) VALUES (?,?,?,?,?,?)`,
        lastInsertRowid, it.product_id, m.recommended_qty, it.quantity, m.unit_price, it.reason);
    }
    return lastInsertRowid;
  });
  return getCart(cartId);
}

export function getCart(cartId) {
  const cart = one(`SELECT c.*, u.full_name AS reviewed_by_name FROM replenishment_cart c
                    LEFT JOIN app_user u ON u.user_id = c.reviewed_by WHERE c.cart_id = ?`, cartId);
  if (!cart) throw new HttpError(404, 'Cart not found');
  const items = all(`SELECT ci.*, p.name, p.sku, p.unit, s.name AS supplier_name, s.supplier_id,
                       ROUND(ci.quantity * ci.unit_price, 2) AS subtotal
                     FROM cart_item ci JOIN product p ON p.product_id = ci.product_id
                     JOIN supplier s ON s.supplier_id = p.supplier_id
                     WHERE ci.cart_id = ? ORDER BY s.name, p.name`, cartId);
  return { ...cart, items, total: round2(items.reduce((s, i) => s + i.subtotal, 0)) };
}

export function getCurrentCart() {
  const c = one("SELECT cart_id FROM replenishment_cart WHERE status = 'Draft' ORDER BY cart_id DESC LIMIT 1");
  return c ? getCart(c.cart_id) : null;
}

function draftCart(cartId) {
  const cart = one('SELECT * FROM replenishment_cart WHERE cart_id = ?', cartId);
  if (!cart) throw new HttpError(404, 'Cart not found');
  if (cart.status !== 'Draft') throw new HttpError(409, `Cart is ${cart.status} and can no longer be edited`);
  return cart;
}

export function addCartItem(body) {
  const productId = requireInt(body.product_id, 'product_id', { min: 1 });
  const quantity = requireInt(body.quantity, 'quantity', { min: 1, max: 100000 });
  const product = one('SELECT * FROM product WHERE product_id = ?', productId);
  if (!product) throw new HttpError(404, 'Product not found');
  let cart = one("SELECT * FROM replenishment_cart WHERE status = 'Draft' ORDER BY cart_id DESC LIMIT 1");
  if (!cart) {
    const { lastInsertRowid } = run('INSERT INTO replenishment_cart (status, summary, ai_mode, created_at) VALUES (?,?,?,?)',
      'Draft', 'Cart created manually by the store manager.', 'manual', nowISO());
    cart = { cart_id: lastInsertRowid };
  }
  const existing = one('SELECT * FROM cart_item WHERE cart_id = ? AND product_id = ?', cart.cart_id, productId);
  if (existing) run('UPDATE cart_item SET quantity = ? WHERE cart_item_id = ?', quantity, existing.cart_item_id);
  else run(`INSERT INTO cart_item (cart_id, product_id, recommended_qty, quantity, unit_price, reason) VALUES (?,?,?,?,?,?)`,
    cart.cart_id, productId, 0, quantity, product.unit_price, 'Added manually by store manager');
  return getCart(cart.cart_id);
}

export function updateCartItem(cartId, itemId, body) {
  draftCart(cartId);
  const quantity = requireInt(body.quantity, 'quantity', { min: 1, max: 100000 });
  const r = run('UPDATE cart_item SET quantity = ? WHERE cart_item_id = ? AND cart_id = ?', quantity, itemId, cartId);
  if (!r.changes) throw new HttpError(404, 'Cart item not found');
  return getCart(cartId);
}

export function removeCartItem(cartId, itemId) {
  draftCart(cartId);
  run('DELETE FROM cart_item WHERE cart_item_id = ? AND cart_id = ?', itemId, cartId);
  return getCart(cartId);
}

export function rejectCart(cartId, user) {
  draftCart(cartId);
  run("UPDATE replenishment_cart SET status = 'Rejected', reviewed_by = ?, reviewed_at = ? WHERE cart_id = ?", user.user_id, nowISO(), cartId);
  return getCart(cartId);
}

// Step 3 -> 4: approval creates one purchase order per supplier; the agent writes and sends (simulated) each PO email.
export async function approveCart(cartId, user) {
  draftCart(cartId);
  const cart = getCart(cartId);
  if (!cart.items.length) throw new HttpError(400, 'Cannot approve an empty cart');
  const bySupplier = new Map();
  for (const it of cart.items) {
    if (!bySupplier.has(it.supplier_id)) bySupplier.set(it.supplier_id, []);
    bySupplier.get(it.supplier_id).push(it);
  }
  const poIds = transaction(() => {
    const ids = [];
    for (const [supplierId, items] of bySupplier) {
      const supplier = one('SELECT * FROM supplier WHERE supplier_id = ?', supplierId);
      const total = round2(items.reduce((s, i) => s + i.quantity * i.unit_price, 0));
      const { lastInsertRowid: poId } = run(`INSERT INTO purchase_order (supplier_id, cart_id, order_date, expected_delivery, status, total_amount, created_by)
           VALUES (?,?,?,?,?,?,?)`, supplierId, cartId, today(), addDays(today(), supplier.lead_time), 'Sent', total, user.user_id);
      for (const i of items) {
        run('INSERT INTO purchase_order_item (po_id, product_id, quantity_ordered, unit_price) VALUES (?,?,?,?)', poId, i.product_id, i.quantity, i.unit_price);
      }
      addEvent(poId, 'Sent', `Purchase order ${poNumber(poId)} (${items.length} line(s), $${total.toFixed(2)}) approved by ${user.full_name}.`, 'system');
      ids.push(poId);
    }
    run("UPDATE replenishment_cart SET status = 'Approved', reviewed_by = ?, reviewed_at = ? WHERE cart_id = ?", user.user_id, nowISO(), cartId);
    return ids;
  });
  for (const poId of poIds) {
    const po = getOrder(poId);
    const email = await agent.draftSupplierEmail(po);
    run('UPDATE purchase_order SET po_email_subject = ?, po_email_body = ? WHERE po_id = ?', email.subject, email.body, poId);
    addEvent(poId, 'Sent', `AI agent (${email.mode}) wrote the purchase order email and sent it to ${po.supplier_name} (simulated): "${email.subject}".`, 'agent');
  }
  return { cart: getCart(cartId), orders: poIds.map(getOrder) };
}

// ---------------------------------------------------------------------------
// Purchase orders & tracking (steps 4-5)
// ---------------------------------------------------------------------------
function addEvent(poId, status, message, source) {
  run('INSERT INTO order_event (po_id, status, message, source, created_at) VALUES (?,?,?,?,?)', poId, status, message, source, nowISO());
}

function decorate(po) {
  const open = ['Sent', 'Confirmed', 'In Transit'].includes(po.status);
  return { ...po, po_number: poNumber(po.po_id), is_delayed: open && (po.delay_flag === 1 || po.expected_delivery < today()) };
}

export function listOrders() {
  return all(`SELECT po.*, s.name AS supplier_name,
                (SELECT COUNT(*) FROM purchase_order_item i WHERE i.po_id = po.po_id) AS line_count
              FROM purchase_order po JOIN supplier s ON s.supplier_id = po.supplier_id
              ORDER BY po.po_id DESC`).map(decorate);
}

export function getOrder(poId) {
  const po = one(`SELECT po.*, s.name AS supplier_name, s.contact_info, s.lead_time, u.full_name AS created_by_name
                  FROM purchase_order po JOIN supplier s ON s.supplier_id = po.supplier_id
                  LEFT JOIN app_user u ON u.user_id = po.created_by WHERE po.po_id = ?`, poId);
  if (!po) throw new HttpError(404, 'Purchase order not found');
  const items = all(`SELECT i.*, p.name, p.sku, p.unit, p.storage_type,
                       rl.name AS recommended_location_name, sl.name AS storage_location_name
                     FROM purchase_order_item i JOIN product p ON p.product_id = i.product_id
                     LEFT JOIN storage_location rl ON rl.location_id = i.recommended_location_id
                     LEFT JOIN storage_location sl ON sl.location_id = i.storage_location_id
                     WHERE i.po_id = ? ORDER BY i.item_id`, poId);
  const events = all('SELECT * FROM order_event WHERE po_id = ? ORDER BY created_at, event_id', poId);
  return { ...decorate(po), items, events };
}

const NEXT_STATUS = { Sent: 'Confirmed', Confirmed: 'In Transit', 'In Transit': 'Delivered' };

// Simulated supplier: writes a realistic free-text email, which then goes through the same
// agent pipeline as a real supplier message (interpret -> validate -> apply).
export async function simulateSupplierUpdate(poId, { forceDelay = false } = {}) {
  const po = getOrder(poId);
  const next = NEXT_STATUS[po.status];
  if (!next) throw new HttpError(409, `Order is ${po.status}; the supplier has nothing further to report`);
  const delay = forceDelay || (next !== 'Delivered' && Math.random() < 0.25);
  const sign = `\n\nRegards,\n${po.supplier_name} Customer Service`;
  let message;
  if (delay) {
    const newEta = addDays(po.expected_delivery < today() ? today() : po.expected_delivery, 2);
    message = `Hello, unfortunately our carrier is running behind schedule this week. ${po.po_number} will now arrive on ${newEta} instead of ${po.expected_delivery}. We apologise for the inconvenience.${sign}`;
  } else {
    message = {
      Confirmed: `Hi, thank you for purchase order ${po.po_number}. We confirm the order and all lines are in stock. Expected delivery ${po.expected_delivery}.${sign}`,
      'In Transit': `Good news: ${po.po_number} was dispatched this morning and is on the way. Tracking number TRK${100000 + poId * 37}.${sign}`,
      Delivered: `Our driver has delivered ${po.po_number} to your receiving dock 1. Please check the goods and sign the delivery note.${sign}`,
    }[next];
  }
  return (await processSupplierMessage(poId, { message })).order;
}

// Step 5: the agent reads a supplier's free-text message; the in-house system validates and applies it.
export async function processSupplierMessage(poId, body) {
  const text = String(body.message || '').trim();
  if (!text) throw new HttpError(400, 'Paste the supplier message first');
  if (text.length > 4000) throw new HttpError(400, 'Message is too long (max 4000 characters)');
  const po = getOrder(poId);
  if (!['Sent', 'Confirmed', 'In Transit'].includes(po.status)) throw new HttpError(409, `Order is ${po.status}; supplier updates are no longer expected`);

  const r = await agent.interpretSupplierMessage(po, text);
  const flow = ['Sent', 'Confirmed', 'In Transit', 'Delivered'];
  // Validation: status may only move forward; ETA must be a real date on/after the order date.
  const status = r.status && flow.indexOf(r.status) > flow.indexOf(po.status) ? r.status : po.status;
  const eta = r.expected_delivery && !Number.isNaN(Date.parse(r.expected_delivery)) && r.expected_delivery >= po.order_date ? r.expected_delivery : po.expected_delivery;
  const delayed = status !== 'Delivered' && (r.delayed || eta > po.expected_delivery || po.delay_flag === 1);
  transaction(() => {
    run('UPDATE purchase_order SET status = ?, expected_delivery = ?, delay_flag = ?, ai_summary = ? WHERE po_id = ?', status, eta, delayed ? 1 : 0, r.summary, poId);
    addEvent(poId, status, `Supplier message: "${text.replace(/\s+/g, ' ').slice(0, 400)}"`, 'supplier');
    addEvent(poId, status, `AI agent (${r.mode}) read the message: ${r.summary}` +
      (status !== po.status ? ` Status updated ${po.status} → ${status}.` : '') + (eta !== po.expected_delivery ? ` ETA updated to ${eta}.` : ''), 'agent');
  });
  return { interpretation: { ...r, applied_status: status, applied_eta: eta, delayed }, order: getOrder(poId) };
}

export async function summarizeOrder(poId) {
  const po = getOrder(poId);
  const result = await agent.summarizeOrder(
    { po_number: po.po_number, supplier_name: po.supplier_name, status: po.status, order_date: po.order_date,
      expected_delivery: po.expected_delivery, delay_flag: po.delay_flag, total_amount: po.total_amount },
    po.events);
  run('UPDATE purchase_order SET ai_summary = ? WHERE po_id = ?', result.summary, poId);
  if (result.delayed && ['Sent', 'Confirmed', 'In Transit'].includes(po.status)) run('UPDATE purchase_order SET delay_flag = 1 WHERE po_id = ?', poId);
  return { ...result, order: getOrder(poId) };
}

export function cancelOrder(poId, user) {
  const po = getOrder(poId);
  if (!['Sent', 'Confirmed'].includes(po.status)) throw new HttpError(409, 'Only orders not yet shipped can be cancelled');
  run("UPDATE purchase_order SET status = 'Cancelled' WHERE po_id = ?", poId);
  addEvent(poId, 'Cancelled', `Order cancelled by ${user.full_name}.`, 'user');
  return getOrder(poId);
}

// ---------------------------------------------------------------------------
// Receiving & storage (steps 6-9)
// ---------------------------------------------------------------------------
export async function receiveOrder(poId, body, user) {
  const po = getOrder(poId);
  if (po.status !== 'Delivered') throw new HttpError(409, `Only Delivered orders can be received (this one is ${po.status})`);
  const input = new Map((Array.isArray(body.items) ? body.items : []).map((i) => [Number(i.item_id), i]));
  const checked = po.items.map((it) => {
    const row = input.get(it.item_id);
    if (!row) throw new HttpError(400, `Missing received quantity for ${it.name}`);
    const received = requireInt(row.quantity_received, `Received quantity for ${it.name}`, { max: it.quantity_ordered * 2 });
    const damaged = requireInt(row.quantity_damaged ?? 0, `Damaged quantity for ${it.name}`, { max: it.quantity_ordered * 2 });
    return { ...it, quantity_received: received, quantity_damaged: damaged, receive_note: String(row.note || '').slice(0, 300) };
  });
  const discrepancy = agent.describeDiscrepancies(checked);
  transaction(() => {
    for (const it of checked) {
      run('UPDATE purchase_order_item SET quantity_received = ?, quantity_damaged = ?, receive_note = ? WHERE item_id = ?',
        it.quantity_received, it.quantity_damaged, it.receive_note, it.item_id);
    }
    run("UPDATE purchase_order SET status = 'Received' WHERE po_id = ?", poId);
    addEvent(poId, 'Received', `Goods-in check by ${user.full_name}. ${discrepancy}`, 'user');
  });
  const claim = await agent.draftDiscrepancyClaim(po, checked);
  if (claim) {
    run('UPDATE purchase_order SET claim_subject = ?, claim_body = ? WHERE po_id = ?', claim.subject, claim.body, poId);
    addEvent(poId, 'Received', `AI agent (${claim.mode}) drafted a discrepancy claim to ${po.supplier_name}: "${claim.subject}".`, 'agent');
  }
  await recommendStorageForOrder(poId);
  return { discrepancy, order: getOrder(poId) };
}

export async function recommendStorageForOrder(poId) {
  const po = getOrder(poId);
  if (po.status !== 'Received') throw new HttpError(409, 'Storage can only be assigned to received orders');
  const pending = po.items.filter((i) => !i.storage_confirmed && i.quantity_received > 0)
    .map((i) => ({ item_id: i.item_id, product_id: i.product_id, name: i.name, storage_type: i.storage_type, quantity: i.quantity_received }));
  const { mode, recommendations } = await agent.recommendStorage(pending);
  transaction(() => {
    for (const r of recommendations) {
      run('UPDATE purchase_order_item SET recommended_location_id = ?, recommendation_reason = ? WHERE item_id = ?', r.location_id, r.reason, r.item_id);
    }
    if (recommendations.length) addEvent(poId, 'Received', `AI agent (${mode}) recommended storage locations for ${recommendations.length} item(s).`, 'agent');
  });
  // Lines where nothing usable arrived need no storage
  run('UPDATE purchase_order_item SET storage_confirmed = 1 WHERE po_id = ? AND quantity_received = 0', poId);
  completeIfStored(poId);
  return getOrder(poId);
}

// Steps 8-9: warehouse staff scan the barcode and confirm the location; inventory is then updated.
export function confirmStorage(poId, itemId, body, user) {
  const po = getOrder(poId);
  if (po.status !== 'Received') throw new HttpError(409, 'Order is not awaiting storage');
  const item = po.items.find((i) => i.item_id === Number(itemId));
  if (!item) throw new HttpError(404, 'Order item not found');
  if (item.storage_confirmed) throw new HttpError(409, 'Storage already confirmed for this item');
  if (String(body.scanned_sku || '').trim().toUpperCase() !== item.sku) {
    throw new HttpError(400, `Scanned barcode does not match ${item.name} (expected ${item.sku})`);
  }
  const location = agent.locationUsage().find((l) => l.location_id === Number(body.location_id));
  if (!location) throw new HttpError(400, 'Choose a valid storage location');
  if (location.location_type !== item.storage_type) {
    throw new HttpError(400, `${item.name} requires ${item.storage_type} storage; ${location.name} is ${location.location_type}`);
  }
  if (item.quantity_received > location.free) {
    throw new HttpError(409, `${location.name} only has ${location.free} units free (need ${item.quantity_received})`);
  }
  transaction(() => {
    const inv = one('SELECT * FROM inventory WHERE product_id = ? AND storage_location_id = ?', item.product_id, location.location_id);
    if (inv) run('UPDATE inventory SET quantity_on_hand = quantity_on_hand + ?, last_updated = ? WHERE inventory_id = ?', item.quantity_received, nowISO(), inv.inventory_id);
    else run('INSERT INTO inventory (product_id, quantity_on_hand, storage_location_id, last_updated) VALUES (?,?,?,?)', item.product_id, item.quantity_received, location.location_id, nowISO());
    run(`INSERT INTO inventory_transaction (product_id, location_id, txn_type, quantity, reference, user_id, created_at)
         VALUES (?,?,?,?,?,?,?)`, item.product_id, location.location_id, 'receipt', item.quantity_received, po.po_number, user.user_id, nowISO());
    run('UPDATE purchase_order_item SET storage_location_id = ?, storage_confirmed = 1, confirmed_by = ?, confirmed_at = ? WHERE item_id = ?',
      location.location_id, user.user_id, nowISO(), item.item_id);
    addEvent(poId, 'Received', `${item.quantity_received} × ${item.name} stored in ${location.name} (barcode ${item.sku} scanned by ${user.full_name}).`, 'user');
  });
  completeIfStored(poId);
  return getOrder(poId);
}

function completeIfStored(poId) {
  const left = one('SELECT COUNT(*) AS n FROM purchase_order_item WHERE po_id = ? AND storage_confirmed = 0', poId).n;
  const po = one('SELECT status FROM purchase_order WHERE po_id = ?', poId);
  if (!left && po.status === 'Received') {
    run("UPDATE purchase_order SET status = 'Completed' WHERE po_id = ?", poId);
    addEvent(poId, 'Completed', 'All items stored. Inventory records and dashboard updated.', 'system');
  }
}

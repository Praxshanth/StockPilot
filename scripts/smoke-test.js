// End-to-end test of the 9-step process through the HTTP API, on a throwaway database (rules-engine mode).
import { spawn } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import assert from 'node:assert/strict';

const PORT = 3999;
const dbFile = path.join(os.tmpdir(), `inventory-test-${Date.now()}.db`);
const server = spawn(process.execPath, ['app/server.js'], {
  env: { ...process.env, PORT: String(PORT), DB_PATH: dbFile, LLM_PROVIDER: 'rules' },
  stdio: ['ignore', 'pipe', 'inherit'],
});
await new Promise((resolve, reject) => {
  server.stdout.on('data', (d) => d.toString().includes('running at') && resolve());
  server.on('exit', (code) => reject(new Error('server exited ' + code)));
});

const base = `http://localhost:${PORT}`;
let token;
async function api(method, url, body, expectStatus = 200) {
  const res = await fetch(base + url, {
    method, headers: { 'content-type': 'application/json', ...(token ? { authorization: 'Bearer ' + token } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json();
  assert.equal(res.status, expectStatus, `${method} ${url} -> ${res.status} ${JSON.stringify(data)}`);
  return data;
}
const step = (name) => console.log('✔', name);

try {
  await api('GET', '/api/dashboard', null, 401);
  await api('POST', '/api/login', { username: 'manager', password: 'wrong' }, 401);
  ({ token } = await api('POST', '/api/login', { username: 'manager', password: 'manager123' }));
  step('Authentication');

  const dash = await api('GET', '/api/dashboard');
  assert.ok(dash.kpis.outOfStock >= 1 && dash.attention.length > 0);
  step(`1. Monitor stock — ${dash.kpis.lowStock} low, ${dash.kpis.outOfStock} out of stock`);

  let cart = await api('POST', '/api/carts/generate');
  assert.equal(cart.status, 'Draft');
  assert.ok(cart.items.length > 0 && cart.items.every((i) => i.quantity > 0 && i.reason));
  assert.ok(cart.items.some((i) => i.sku === 'SUG-011'), 'out-of-stock sugar must be recommended');
  assert.ok(!cart.items.some((i) => i.sku === 'ICE-014'), 'ice cream is covered by an open order');
  step(`2. Generate cart — ${cart.items.length} items, total $${cart.total}`);

  const first = cart.items[0];
  cart = await api('PUT', `/api/carts/${cart.cart_id}/items/${first.cart_item_id}`, { quantity: first.quantity + 10 });
  assert.equal(cart.items.find((i) => i.cart_item_id === first.cart_item_id).quantity, first.quantity + 10);
  await api('PUT', `/api/carts/${cart.cart_id}/items/${first.cart_item_id}`, { quantity: -3 }, 400);
  step('3. Review & edit quantities (with validation)');

  const { orders } = await api('POST', `/api/carts/${cart.cart_id}/approve`);
  assert.ok(orders.length >= 2 && orders.every((o) => o.status === 'Sent'));
  assert.ok(orders.every((o) => o.po_email_body.includes(o.po_number) && o.items.every((i) => o.po_email_body.includes(i.sku))), 'agent drafts PO email');
  await api('PUT', `/api/carts/${cart.cart_id}/items/${first.cart_item_id}`, { quantity: 5 }, 409);
  step(`4. Approve & place orders — ${orders.map((o) => o.po_number).join(', ')}`);

  const po = orders[0];
  await api('POST', `/api/orders/${po.po_id}/simulate`, { forceDelay: true });
  let order = await api('GET', `/api/orders/${po.po_id}`);
  assert.equal(order.is_delayed, true);
  const summary = await api('POST', `/api/orders/${po.po_id}/summarize`);
  assert.ok(summary.delayed && summary.summary.includes(po.po_number));
  for (let i = 0; i < 12 && order.status !== 'Delivered'; i++) order = await api('POST', `/api/orders/${po.po_id}/simulate`, {});
  assert.equal(order.status, 'Delivered');
  const other = orders[1];
  const msg = await api('POST', `/api/orders/${other.po_id}/supplier-message`, { message: `Hi, we confirm ${other.po_number}. Unfortunately it is delayed; new delivery date 2099-01-15.` });
  assert.equal(msg.order.status, 'Confirmed');
  assert.equal(msg.order.expected_delivery, '2099-01-15');
  assert.equal(msg.order.is_delayed, true);
  await api('POST', `/api/orders/${other.po_id}/supplier-message`, { message: '' }, 400);
  step('5. Track order — PO emails drafted, supplier emails interpreted, delay flagged, delivered');

  // Warehouse staff take over
  ({ token } = await api('POST', '/api/login', { username: 'staff', password: 'staff123' }));
  await api('POST', '/api/carts/generate', null, 403);
  const short = order.items.reduce((a, b) => (b.quantity_ordered > a.quantity_ordered ? b : a));
  const received = await api('POST', `/api/orders/${po.po_id}/receive`, {
    items: order.items.map((i) => ({ item_id: i.item_id, quantity_received: i === short ? i.quantity_ordered - 5 : i.quantity_ordered, quantity_damaged: i === short ? 2 : 0 })),
  });
  assert.match(received.discrepancy, /3 missing/);
  assert.equal(received.order.status, 'Received');
  assert.match(received.order.claim_body, /3 missing/, 'agent drafts discrepancy claim');
  step(`6. Receive items — "${received.discrepancy}"`);

  assert.ok(received.order.items.every((i) => i.recommended_location_id));
  step('7. Assign storage — AI recommended a location for every item');

  const before = (await api('GET', '/api/products')).find((p) => p.product_id === short.product_id).on_hand;
  const pending = received.order.items.filter((i) => !i.storage_confirmed);
  await api('POST', `/api/orders/${po.po_id}/items/${pending[0].item_id}/confirm-storage`, { location_id: pending[0].recommended_location_id, scanned_sku: 'WRONG-1' }, 400);
  let final;
  for (const it of pending) {
    final = await api('POST', `/api/orders/${po.po_id}/items/${it.item_id}/confirm-storage`, { location_id: it.recommended_location_id, scanned_sku: it.sku });
  }
  assert.equal(final.status, 'Completed');
  step('8. Confirm storage — barcode checked, order completed');

  const after = (await api('GET', '/api/products')).find((p) => p.product_id === short.product_id).on_hand;
  assert.equal(after - before, short.quantity_ordered - 5);
  const txns = await api('GET', '/api/transactions');
  assert.ok(txns.some((t) => t.reference === po.po_number && t.txn_type === 'receipt'));
  step(`9. Update inventory — on hand ${before} → ${after}, receipt transactions logged`);

  const flour = (await api('GET', '/api/products')).find((p) => p.sku === 'FLR-006');
  const sale = await api('POST', '/api/sales', { product_id: flour.product_id, quantity: flour.on_hand - 10 });
  assert.ok(sale.agent && sale.agent.products.includes(flour.name), 'monitoring agent reacts to low stock');
  ({ token } = await api('POST', '/api/login', { username: 'manager', password: 'manager123' }));
  const auto = (await api('GET', '/api/carts/current')).cart;
  assert.ok(['low_stock'].includes(auto.trigger_source) || auto.items.some((i) => i.sku === 'FLR-006'));
  step(`Autonomous monitoring — sale dropped flour to 10, agent ${sale.agent.action.replace('_', ' ')}`);

  console.log('\nAll smoke tests passed.');
} catch (err) {
  console.error('\n✖ Smoke test failed:', err.message);
  process.exitCode = 1;
} finally {
  server.kill();
  await new Promise((r) => setTimeout(r, 200));
  for (const f of [dbFile, dbFile + '-wal', dbFile + '-shm']) fs.rmSync(f, { force: true });
}

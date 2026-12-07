// Data access layer: schema, seed data and small query helpers (node:sqlite, no dependencies).
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const DB_PATH = process.env.DB_PATH || path.join(ROOT, 'data', 'inventory.db');

if (DB_PATH !== ':memory:') fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
export const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA foreign_keys = ON;');

// ---------- helpers ----------
export const all = (sql, ...p) => db.prepare(sql).all(...p);
export const one = (sql, ...p) => db.prepare(sql).get(...p);
export const run = (sql, ...p) => db.prepare(sql).run(...p);

export function transaction(fn) {
  db.exec('BEGIN');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export function addDays(dateStr, n) {
  const d = new Date(dateStr + 'T12:00:00');
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
}
export const nowISO = () => new Date().toISOString();

export function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  return { salt, hash: crypto.scryptSync(password, salt, 32).toString('hex') };
}

// ---------- schema ----------
const SCHEMA = `
CREATE TABLE IF NOT EXISTS supplier (
  supplier_id   INTEGER PRIMARY KEY AUTOINCREMENT,
  name          TEXT NOT NULL UNIQUE,
  contact_info  TEXT,
  lead_time     INTEGER NOT NULL DEFAULT 3 CHECK (lead_time >= 0),
  rating        REAL CHECK (rating BETWEEN 0 AND 5)
);
CREATE TABLE IF NOT EXISTS product (
  product_id        INTEGER PRIMARY KEY AUTOINCREMENT,
  sku               TEXT NOT NULL UNIQUE,
  name              TEXT NOT NULL,
  category          TEXT NOT NULL,
  unit              TEXT NOT NULL,
  unit_price        REAL NOT NULL CHECK (unit_price >= 0),
  reorder_threshold INTEGER NOT NULL DEFAULT 0 CHECK (reorder_threshold >= 0),
  storage_type      TEXT NOT NULL,
  supplier_id       INTEGER NOT NULL REFERENCES supplier(supplier_id)
);
CREATE TABLE IF NOT EXISTS storage_location (
  location_id   INTEGER PRIMARY KEY AUTOINCREMENT,
  name          TEXT NOT NULL UNIQUE,
  capacity      INTEGER NOT NULL CHECK (capacity > 0),
  location_type TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS inventory (
  inventory_id        INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id          INTEGER NOT NULL REFERENCES product(product_id),
  quantity_on_hand    INTEGER NOT NULL DEFAULT 0 CHECK (quantity_on_hand >= 0),
  storage_location_id INTEGER NOT NULL REFERENCES storage_location(location_id),
  last_updated        TEXT NOT NULL,
  UNIQUE (product_id, storage_location_id)
);
CREATE TABLE IF NOT EXISTS replenishment_cart (
  cart_id      INTEGER PRIMARY KEY AUTOINCREMENT,
  status       TEXT NOT NULL CHECK (status IN ('Draft','Approved','Rejected','Superseded')),
  summary      TEXT,
  ai_mode      TEXT NOT NULL,
  trigger_source TEXT NOT NULL DEFAULT 'manual' CHECK (trigger_source IN ('manual','low_stock','scheduled')),
  created_at   TEXT NOT NULL,
  reviewed_by  INTEGER REFERENCES app_user(user_id),
  reviewed_at  TEXT
);
CREATE TABLE IF NOT EXISTS cart_item (
  cart_item_id    INTEGER PRIMARY KEY AUTOINCREMENT,
  cart_id         INTEGER NOT NULL REFERENCES replenishment_cart(cart_id) ON DELETE CASCADE,
  product_id      INTEGER NOT NULL REFERENCES product(product_id),
  recommended_qty INTEGER NOT NULL DEFAULT 0,
  quantity        INTEGER NOT NULL CHECK (quantity > 0),
  unit_price      REAL NOT NULL,
  reason          TEXT,
  UNIQUE (cart_id, product_id)
);
CREATE TABLE IF NOT EXISTS purchase_order (
  po_id             INTEGER PRIMARY KEY AUTOINCREMENT,
  supplier_id       INTEGER NOT NULL REFERENCES supplier(supplier_id),
  cart_id           INTEGER REFERENCES replenishment_cart(cart_id),
  order_date        TEXT NOT NULL,
  expected_delivery TEXT NOT NULL,
  status            TEXT NOT NULL CHECK (status IN ('Sent','Confirmed','In Transit','Delivered','Received','Completed','Cancelled')),
  total_amount      REAL NOT NULL DEFAULT 0,
  delay_flag        INTEGER NOT NULL DEFAULT 0,
  ai_summary        TEXT,
  po_email_subject  TEXT,
  po_email_body     TEXT,
  claim_subject     TEXT,
  claim_body        TEXT,
  created_by        INTEGER REFERENCES app_user(user_id)
);
CREATE TABLE IF NOT EXISTS purchase_order_item (
  item_id                 INTEGER PRIMARY KEY AUTOINCREMENT,
  po_id                   INTEGER NOT NULL REFERENCES purchase_order(po_id) ON DELETE CASCADE,
  product_id              INTEGER NOT NULL REFERENCES product(product_id),
  quantity_ordered        INTEGER NOT NULL CHECK (quantity_ordered > 0),
  unit_price              REAL NOT NULL,
  quantity_received       INTEGER CHECK (quantity_received >= 0),
  quantity_damaged        INTEGER NOT NULL DEFAULT 0 CHECK (quantity_damaged >= 0),
  receive_note            TEXT,
  recommended_location_id INTEGER REFERENCES storage_location(location_id),
  recommendation_reason   TEXT,
  storage_location_id     INTEGER REFERENCES storage_location(location_id),
  storage_confirmed       INTEGER NOT NULL DEFAULT 0,
  confirmed_by            INTEGER REFERENCES app_user(user_id),
  confirmed_at            TEXT
);
CREATE TABLE IF NOT EXISTS order_event (
  event_id   INTEGER PRIMARY KEY AUTOINCREMENT,
  po_id      INTEGER NOT NULL REFERENCES purchase_order(po_id) ON DELETE CASCADE,
  status     TEXT NOT NULL,
  message    TEXT NOT NULL,
  source     TEXT NOT NULL CHECK (source IN ('system','supplier','agent','user')),
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS inventory_transaction (
  txn_id      INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id  INTEGER NOT NULL REFERENCES product(product_id),
  location_id INTEGER REFERENCES storage_location(location_id),
  txn_type    TEXT NOT NULL CHECK (txn_type IN ('sale','receipt','adjustment')),
  quantity    INTEGER NOT NULL,
  reference   TEXT,
  user_id     INTEGER REFERENCES app_user(user_id),
  created_at  TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS agent_log (
  log_id     INTEGER PRIMARY KEY AUTOINCREMENT,
  task       TEXT NOT NULL,
  mode       TEXT NOT NULL,
  summary    TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS app_user (
  user_id       INTEGER PRIMARY KEY AUTOINCREMENT,
  username      TEXT NOT NULL UNIQUE,
  full_name     TEXT NOT NULL,
  role          TEXT NOT NULL CHECK (role IN ('manager','staff')),
  password_hash TEXT NOT NULL,
  salt          TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS session (
  token      TEXT PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES app_user(user_id) ON DELETE CASCADE,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_txn_product ON inventory_transaction(product_id, txn_type, created_at);
CREATE INDEX IF NOT EXISTS idx_poi_po ON purchase_order_item(po_id);
`;

const TABLES = ['session', 'agent_log', 'inventory_transaction', 'order_event', 'purchase_order_item', 'purchase_order',
  'cart_item', 'replenishment_cart', 'inventory', 'product', 'storage_location', 'supplier', 'app_user'];

// ---------- seed data ----------
const SUPPLIERS = [
  ['CoolChain Dairy', 'orders@coolchain.example · +1 555 0101', 2, 4.6],
  ['Golden Harvest Grains', 'sales@goldenharvest.example · +1 555 0102', 5, 4.2],
  ['PantryPlus Distributors', 'po@pantryplus.example · +1 555 0103', 4, 3.9],
  ['Arctic Foods Ltd', 'supply@arcticfoods.example · +1 555 0104', 6, 4.4],
  ['CleanHome Supplies', 'trade@cleanhome.example · +1 555 0105', 3, 4.0],
];
const LOCATIONS = [
  ['Cold Room A', 600, 'Chilled'], ['Cold Room B', 400, 'Chilled'], ['Freezer 1', 500, 'Frozen'],
  ['Aisle 1 - Shelf A', 800, 'Dry'], ['Aisle 1 - Shelf B', 800, 'Dry'],
  ['Aisle 2 - Shelf A', 700, 'Ambient'], ['Aisle 3 - Shelf B', 700, 'Ambient'],
];
// sku, name, category, unit, price, threshold, storage type, supplier#, on hand, avg daily demand, location#
const PRODUCTS = [
  ['MLK-001', 'Whole Milk 1L', 'Dairy', 'bottle', 2.0, 40, 'Chilled', 1, 20, 9, 1],
  ['YGT-002', 'Greek Yogurt 500g', 'Dairy', 'tub', 3.5, 25, 'Chilled', 1, 60, 4, 1],
  ['CHS-003', 'Cheddar Cheese 400g', 'Dairy', 'block', 5.25, 15, 'Chilled', 1, 0, 3, 2],
  ['BTR-004', 'Butter 250g', 'Dairy', 'block', 3.1, 20, 'Chilled', 1, 45, 3, 2],
  ['RCE-005', 'Basmati Rice 5kg', 'Grains', 'bag', 15.0, 35, 'Dry', 2, 30, 4, 4],
  ['FLR-006', 'Plain Flour 2kg', 'Grains', 'bag', 2.4, 25, 'Dry', 2, 80, 3, 4],
  ['PST-007', 'Spaghetti 500g', 'Grains', 'pack', 1.3, 40, 'Dry', 2, 35, 6, 5],
  ['OAT-008', 'Rolled Oats 1kg', 'Grains', 'bag', 2.9, 20, 'Dry', 2, 95, 2, 5],
  ['OIL-009', 'Cooking Oil 2L', 'Pantry', 'bottle', 8.0, 25, 'Ambient', 3, 10, 3, 6],
  ['TOM-010', 'Canned Tomatoes 400g', 'Pantry', 'can', 0.9, 50, 'Ambient', 3, 140, 7, 6],
  ['SUG-011', 'White Sugar 1kg', 'Pantry', 'bag', 1.6, 30, 'Ambient', 3, 0, 3, 6],
  ['COF-012', 'Ground Coffee 500g', 'Pantry', 'pack', 7.5, 15, 'Ambient', 3, 22, 2, 7],
  ['PEA-013', 'Frozen Peas 1kg', 'Frozen', 'bag', 2.2, 30, 'Frozen', 4, 50, 3, 3],
  ['ICE-014', 'Vanilla Ice Cream 1L', 'Frozen', 'tub', 4.8, 20, 'Frozen', 4, 12, 2, 3],
  ['CHK-015', 'Frozen Chicken Breast 1kg', 'Frozen', 'bag', 9.5, 25, 'Frozen', 4, 70, 4, 3],
  ['SOP-016', 'Dish Soap 750ml', 'Household', 'bottle', 2.75, 20, 'Ambient', 5, 33, 1.5, 7],
  ['PTW-017', 'Paper Towels 6-pack', 'Household', 'pack', 6.2, 15, 'Ambient', 5, 18, 2, 7],
];

function mulberry32(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function seed() {
  const rand = mulberry32(42);
  const t = today();
  const stamp = (date) => `${date}T10:00:00.000Z`;

  for (const [username, full_name, role, pw] of [
    ['manager', 'Maya Patel', 'manager', 'manager123'],
    ['staff', 'Sam Okafor', 'staff', 'staff123'],
  ]) {
    const { salt, hash } = hashPassword(pw);
    run('INSERT INTO app_user (username, full_name, role, password_hash, salt) VALUES (?,?,?,?,?)', username, full_name, role, hash, salt);
  }
  for (const s of SUPPLIERS) run('INSERT INTO supplier (name, contact_info, lead_time, rating) VALUES (?,?,?,?)', ...s);
  for (const l of LOCATIONS) run('INSERT INTO storage_location (name, capacity, location_type) VALUES (?,?,?)', ...l);

  PRODUCTS.forEach(([sku, name, cat, unit, price, thr, type, sup, onHand, demand, loc], idx) => {
    const pid = idx + 1;
    run(`INSERT INTO product (sku, name, category, unit, unit_price, reorder_threshold, storage_type, supplier_id)
         VALUES (?,?,?,?,?,?,?,?)`, sku, name, cat, unit, price, thr, type, sup);
    run('INSERT INTO inventory (product_id, quantity_on_hand, storage_location_id, last_updated) VALUES (?,?,?,?)', pid, onHand, loc, nowISO());
    // 30 days of sales history -> demand signal for the agent
    for (let d = 30; d >= 1; d--) {
      const qty = Math.max(0, Math.round(demand * (0.6 + 0.8 * rand())));
      if (qty > 0) run(`INSERT INTO inventory_transaction (product_id, location_id, txn_type, quantity, reference, created_at)
                        VALUES (?,?,?,?,?,?)`, pid, loc, 'sale', -qty, 'POS daily sales', stamp(addDays(t, -d)));
    }
  });

  const po = (supplier, orderDate, eta, status, items, events) => {
    const total = items.reduce((s, [pid, q]) => s + q * PRODUCTS[pid - 1][4], 0);
    const { lastInsertRowid: id } = run(`INSERT INTO purchase_order (supplier_id, order_date, expected_delivery, status, total_amount, created_by)
         VALUES (?,?,?,?,?,1)`, supplier, orderDate, eta, status, total);
    for (const [pid, q, received] of items) {
      run(`INSERT INTO purchase_order_item (po_id, product_id, quantity_ordered, unit_price, quantity_received, storage_location_id, storage_confirmed)
           VALUES (?,?,?,?,?,?,?)`, id, pid, q, PRODUCTS[pid - 1][4], received ?? null,
           received != null ? PRODUCTS[pid - 1][10] : null, received != null ? 1 : 0);
    }
    for (const [date, st, msg, src] of events) run('INSERT INTO order_event (po_id, status, message, source, created_at) VALUES (?,?,?,?,?)', id, st, msg, src, stamp(date));
    return id;
  };

  po(2, addDays(t, -16), addDays(t, -11), 'Completed', [[6, 60, 60], [8, 40, 40]], [
    [addDays(t, -16), 'Sent', 'Purchase order sent to supplier.', 'system'],
    [addDays(t, -15), 'Confirmed', 'Order confirmed by Golden Harvest Grains.', 'supplier'],
    [addDays(t, -11), 'Delivered', 'Delivered to dock 2.', 'supplier'],
    [addDays(t, -11), 'Completed', 'All items received and stored.', 'system'],
  ]);
  for (const [pid, q] of [[6, 60], [8, 40]]) {
    run(`INSERT INTO inventory_transaction (product_id, location_id, txn_type, quantity, reference, created_at) VALUES (?,?,?,?,?,?)`,
      pid, PRODUCTS[pid - 1][10], 'receipt', q, 'PO-0001', stamp(addDays(t, -11)));
  }
  const delayed = po(4, addDays(t, -8), addDays(t, -2), 'In Transit', [[14, 40], [13, 30]], [
    [addDays(t, -8), 'Sent', 'Purchase order sent to supplier.', 'system'],
    [addDays(t, -7), 'Confirmed', 'Order confirmed by Arctic Foods Ltd. ETA ' + addDays(t, -2) + '.', 'supplier'],
    [addDays(t, -3), 'In Transit', 'Shipment left the cold-storage depot. Refrigerated truck #AF-221.', 'supplier'],
    [addDays(t, -1), 'In Transit', 'Truck held at regional hub due to refrigeration unit inspection; new ETA to be advised.', 'supplier'],
  ]);
  run('UPDATE purchase_order SET delay_flag = 1 WHERE po_id = ?', delayed);
  po(3, addDays(t, -4), t, 'Delivered', [[10, 100], [12, 30]], [
    [addDays(t, -4), 'Sent', 'Purchase order sent to supplier.', 'system'],
    [addDays(t, -3), 'Confirmed', 'Order confirmed by PantryPlus Distributors.', 'supplier'],
    [addDays(t, -1), 'In Transit', 'Out for delivery.', 'supplier'],
    [t, 'Delivered', 'Pallet delivered to receiving dock 1. Awaiting goods-in check.', 'supplier'],
  ]);
}

export function initDatabase({ reset = false } = {}) {
  if (reset) for (const tbl of TABLES) db.exec(`DROP TABLE IF EXISTS ${tbl}`);
  db.exec(SCHEMA);
  // Lightweight migration for databases created by earlier versions
  const addColumn = (table, col, def) => {
    if (!all(`PRAGMA table_info(${table})`).some((c) => c.name === col)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${col} ${def}`);
  };
  addColumn('replenishment_cart', 'trigger_source', "TEXT NOT NULL DEFAULT 'manual'");
  for (const col of ['po_email_subject', 'po_email_body', 'claim_subject', 'claim_body']) addColumn('purchase_order', col, 'TEXT');
  if (!one('SELECT COUNT(*) AS n FROM app_user').n) transaction(seed);
}

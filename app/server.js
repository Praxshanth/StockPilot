// HTTP API server + static file host for the web UI. No external dependencies.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
loadEnvFile(path.join(ROOT, '.env'));

const { initDatabase, one, run, nowISO, hashPassword } = await import('./db.js');
const svc = await import('./services.js');
const { HttpError } = svc;
const { modeLabel } = await import('./llm.js');

const reset = process.argv.includes('--reset') || process.argv.includes('--reset-only');
initDatabase({ reset });
if (process.argv.includes('--reset-only')) {
  console.log('Database reset and re-seeded.');
  process.exit(0);
}

// ---------------- auth ----------------
function login({ username, password }) {
  const user = one('SELECT * FROM app_user WHERE username = ?', String(username || '').trim().toLowerCase());
  if (!user) throw new HttpError(401, 'Invalid username or password');
  const { hash } = hashPassword(String(password || ''), user.salt);
  if (!crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(user.password_hash, 'hex'))) {
    throw new HttpError(401, 'Invalid username or password');
  }
  const token = crypto.randomBytes(24).toString('hex');
  run('INSERT INTO session (token, user_id, created_at) VALUES (?,?,?)', token, user.user_id, nowISO());
  return { token, user: publicUser(user) };
}
const publicUser = (u) => ({ user_id: u.user_id, username: u.username, full_name: u.full_name, role: u.role });

function authenticate(req) {
  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!token) return null;
  const u = one('SELECT u.* FROM session s JOIN app_user u ON u.user_id = s.user_id WHERE s.token = ?', token);
  return u ? { ...publicUser(u), token } : null;
}

// ---------------- routes ----------------
const MANAGER = ['manager'];
const ANY = ['manager', 'staff'];
const routes = [];
const route = (method, pattern, roles, handler) =>
  routes.push({ method, regex: new RegExp('^' + pattern.replace(/:(\w+)/g, '(?<$1>\\d+)') + '$'), roles, handler });

route('POST', '/api/login', null, ({ body }) => login(body));
route('POST', '/api/logout', ANY, ({ user }) => { run('DELETE FROM session WHERE token = ?', user.token); return { ok: true }; });
route('GET', '/api/me', ANY, ({ user }) => ({ user: publicUser(user), aiMode: modeLabel(), monitorMinutes: AGENT_INTERVAL_MINUTES }));

route('GET', '/api/dashboard', ANY, () => svc.getDashboard());
route('GET', '/api/products', ANY, () => svc.listProducts());
route('GET', '/api/suppliers', ANY, () => svc.listSuppliers());
route('GET', '/api/locations', ANY, () => svc.listLocations());
route('GET', '/api/transactions', ANY, () => svc.listTransactions());
route('GET', '/api/agent-log', ANY, () => svc.listAgentLog());
route('POST', '/api/sales', ANY, ({ body, user }) => svc.recordSale(body, user));

route('POST', '/api/carts/generate', MANAGER, () => svc.generateCart('manual'));
route('POST', '/api/agent/monitor', MANAGER, async () => ({ result: await svc.autoMonitor('scheduled') }));
route('GET', '/api/carts/current', MANAGER, () => ({ cart: svc.getCurrentCart() }));
route('POST', '/api/carts/current/items', MANAGER, ({ body }) => svc.addCartItem(body));
route('GET', '/api/carts/:id', MANAGER, ({ p }) => svc.getCart(+p.id));
route('PUT', '/api/carts/:id/items/:itemId', MANAGER, ({ p, body }) => svc.updateCartItem(+p.id, +p.itemId, body));
route('DELETE', '/api/carts/:id/items/:itemId', MANAGER, ({ p }) => svc.removeCartItem(+p.id, +p.itemId));
route('POST', '/api/carts/:id/approve', MANAGER, ({ p, user }) => svc.approveCart(+p.id, user));
route('POST', '/api/carts/:id/reject', MANAGER, ({ p, user }) => svc.rejectCart(+p.id, user));

route('GET', '/api/orders', ANY, () => svc.listOrders());
route('GET', '/api/orders/:id', ANY, ({ p }) => svc.getOrder(+p.id));
route('POST', '/api/orders/:id/simulate', ANY, ({ p, body }) => svc.simulateSupplierUpdate(+p.id, { forceDelay: !!body.forceDelay }));
route('POST', '/api/orders/:id/summarize', ANY, ({ p }) => svc.summarizeOrder(+p.id));
route('POST', '/api/orders/:id/supplier-message', ANY, ({ p, body }) => svc.processSupplierMessage(+p.id, body));
route('POST', '/api/orders/:id/cancel', MANAGER, ({ p, user }) => svc.cancelOrder(+p.id, user));
route('POST', '/api/orders/:id/receive', ANY, ({ p, body, user }) => svc.receiveOrder(+p.id, body, user));
route('POST', '/api/orders/:id/recommend-storage', ANY, ({ p }) => svc.recommendStorageForOrder(+p.id));
route('POST', '/api/orders/:id/items/:itemId/confirm-storage', ANY, ({ p, body, user }) => svc.confirmStorage(+p.id, +p.itemId, body, user));

route('POST', '/api/admin/reset', MANAGER, () => { initDatabase({ reset: true }); return { ok: true }; });

// ---------------- http plumbing ----------------
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' };
const PUBLIC = path.join(ROOT, 'public');

function send(res, status, data) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(JSON.stringify(data));
}

async function readBody(req) {
  let raw = '';
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 1e6) throw new HttpError(413, 'Request body too large');
  }
  if (!raw) return {};
  try { return JSON.parse(raw); } catch { throw new HttpError(400, 'Invalid JSON body'); }
}

function serveStatic(req, res, pathname) {
  const file = path.normalize(path.join(PUBLIC, pathname === '/' ? 'index.html' : pathname));
  if (!file.startsWith(PUBLIC) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    res.writeHead(404); return res.end('Not found');
  }
  res.writeHead(200, { 'content-type': (MIME[path.extname(file)] || 'application/octet-stream') + '; charset=utf-8' });
  fs.createReadStream(file).pipe(res);
}

const server = http.createServer(async (req, res) => {
  const { pathname } = new URL(req.url, 'http://localhost');
  if (!pathname.startsWith('/api/')) return serveStatic(req, res, pathname);
  try {
    const match = routes.map((r) => ({ r, m: req.method === r.method && pathname.match(r.regex) })).find((x) => x.m);
    if (!match) throw new HttpError(404, 'Unknown API endpoint');
    const user = authenticate(req);
    if (match.r.roles) {
      if (!user) throw new HttpError(401, 'Please sign in');
      if (!match.r.roles.includes(user.role)) throw new HttpError(403, 'Your role is not allowed to perform this action');
    }
    const body = ['POST', 'PUT'].includes(req.method) ? await readBody(req) : {};
    const result = await match.r.handler({ p: match.m.groups || {}, body, user });
    send(res, 200, result);
  } catch (err) {
    if (!(err instanceof HttpError)) console.error(err);
    send(res, err.status || 500, { error: err instanceof HttpError ? err.message : 'Internal server error' });
  }
});

// Periodic autonomous monitoring: the agent re-checks stock on a schedule (0 disables).
const AGENT_INTERVAL_MINUTES = Number(process.env.AGENT_INTERVAL_MINUTES ?? 60);
if (AGENT_INTERVAL_MINUTES > 0) {
  setInterval(() => svc.autoMonitor('scheduled').catch((e) => console.error('Scheduled monitoring failed:', e)), AGENT_INTERVAL_MINUTES * 60000).unref();
}

const PORT = Number(process.env.PORT || 3000);
server.listen(PORT, () => {
  console.log(`Agentic Inventory System running at http://localhost:${PORT}`);
  console.log(`Scheduled stock monitoring: ${AGENT_INTERVAL_MINUTES > 0 ? `every ${AGENT_INTERVAL_MINUTES} min` : 'off'}`);
  console.log(`AI agent mode: ${modeLabel()}  (set ANTHROPIC_API_KEY or OPENAI_API_KEY in .env to enable the LLM)`);
  console.log('Demo logins: manager / manager123 (Store Manager), staff / staff123 (Warehouse Staff)');
});

function loadEnvFile(file) {
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/i);
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}

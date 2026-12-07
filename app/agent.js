// AI Agent: monitors stock, drafts replenishment carts, summarizes supplier updates, recommends storage.
// Each task computes the facts deterministically ("tools"), optionally asks the LLM to reason over them,
// then validates the LLM output against guardrails. Any LLM failure falls back to the rules engine.
import { all, run, today, addDays, nowISO } from './db.js';
import { llmProvider, modeLabel, completeJSON } from './llm.js';

export const POLICY = {
  demandWindowDays: 30,
  reviewPeriodDays: 7, // how many days of demand an order should cover beyond lead time
  safetyDays: 3,       // safety stock expressed in days of demand
  roundTo: 5,          // order in multiples of 5 units
};
const OPEN_PO = "('Sent','Confirmed','In Transit','Delivered')";

function log(task, mode, summary) {
  run('INSERT INTO agent_log (task, mode, summary, created_at) VALUES (?,?,?,?)', task, mode, summary, nowISO());
}

// ---------------------------------------------------------------------------
// 1. Monitor stock (tool): demand, cover, reorder point and baseline recommendation per product
// ---------------------------------------------------------------------------
export function computeStockMetrics() {
  const since = addDays(today(), -POLICY.demandWindowDays);
  const rows = all(`
    SELECT p.*, s.name AS supplier_name, s.lead_time,
      COALESCE((SELECT SUM(quantity_on_hand) FROM inventory i WHERE i.product_id = p.product_id), 0) AS on_hand,
      COALESCE((SELECT SUM(CASE WHEN po.status IN ${OPEN_PO} THEN poi.quantity_ordered
                               WHEN po.status = 'Received' AND poi.storage_confirmed = 0 THEN COALESCE(poi.quantity_received, 0)
                               ELSE 0 END)
                FROM purchase_order_item poi JOIN purchase_order po ON po.po_id = poi.po_id
                WHERE poi.product_id = p.product_id), 0) AS on_order,
      COALESCE((SELECT -SUM(quantity) FROM inventory_transaction t
                WHERE t.product_id = p.product_id AND t.txn_type = 'sale' AND t.created_at >= ?), 0) AS sold_window,
      (SELECT GROUP_CONCAT(sl.name || ': ' || i.quantity_on_hand, ', ') FROM inventory i
         JOIN storage_location sl ON sl.location_id = i.storage_location_id
         WHERE i.product_id = p.product_id AND i.quantity_on_hand > 0) AS locations
    FROM product p JOIN supplier s ON s.supplier_id = p.supplier_id
    ORDER BY p.product_id`, since);

  return rows.map((r) => {
    const avgDaily = r.sold_window / POLICY.demandWindowDays;
    const reorderPoint = Math.max(r.reorder_threshold, Math.ceil(avgDaily * (r.lead_time + POLICY.safetyDays)));
    const targetLevel = Math.max(r.reorder_threshold * 2,
      Math.ceil(avgDaily * (r.lead_time + POLICY.reviewPeriodDays + POLICY.safetyDays)));
    const position = r.on_hand + r.on_order;
    const needsReorder = position <= reorderPoint;
    const raw = needsReorder ? Math.max(0, targetLevel - position) : 0;
    const recommended = raw > 0 ? Math.ceil(raw / POLICY.roundTo) * POLICY.roundTo : 0;
    const daysCover = avgDaily > 0 ? r.on_hand / avgDaily : null;
    const status = r.on_hand === 0 ? 'out_of_stock' : r.on_hand <= r.reorder_threshold ? 'low' : 'ok';
    const urgency = status === 'out_of_stock' || (daysCover !== null && daysCover < r.lead_time) ? 'high'
      : needsReorder ? 'medium' : 'none';
    return {
      product_id: r.product_id, sku: r.sku, name: r.name, category: r.category, unit: r.unit,
      unit_price: r.unit_price, storage_type: r.storage_type, supplier_id: r.supplier_id,
      supplier_name: r.supplier_name, lead_time: r.lead_time, reorder_threshold: r.reorder_threshold,
      on_hand: r.on_hand, on_order: r.on_order, locations: r.locations || '—',
      avg_daily_demand: Math.round(avgDaily * 10) / 10,
      days_of_cover: daysCover === null ? null : Math.round(daysCover * 10) / 10,
      reorder_point: reorderPoint, target_level: targetLevel,
      needs_reorder: needsReorder, recommended_qty: recommended, status, urgency,
    };
  });
}

export function ruleReason(m) {
  const parts = [];
  if (m.status === 'out_of_stock') parts.push('Out of stock');
  else if (m.status === 'low') parts.push(`Stock (${m.on_hand}) below threshold (${m.reorder_threshold})`);
  else parts.push(`Stock position at/below reorder point (${m.reorder_point})`);
  if (m.days_of_cover !== null && m.status !== 'out_of_stock') parts.push(`${m.days_of_cover} days of cover vs ${m.lead_time}-day lead time`);
  parts.push(`demand ≈ ${m.avg_daily_demand}/day`);
  if (m.on_order) parts.push(`${m.on_order} already on order`);
  return parts.join('; ');
}

// ---------------------------------------------------------------------------
// 2. Generate replenishment cart
// ---------------------------------------------------------------------------
export async function generateReplenishmentCart() {
  const metrics = computeStockMetrics();
  const candidates = metrics.filter((m) => m.recommended_qty > 0);
  const baseline = candidates.map((m) => ({ product_id: m.product_id, quantity: m.recommended_qty, reason: ruleReason(m) }));
  const ruleSummary = candidates.length
    ? `${candidates.length} product(s) need replenishment (${candidates.filter((c) => c.urgency === 'high').length} urgent). ` +
      `Quantities cover lead time + ${POLICY.reviewPeriodDays} days of demand + ${POLICY.safetyDays} days safety stock, net of stock on order.`
    : 'All products are above their reorder points. No replenishment needed right now.';

  if (!llmProvider() || !candidates.length) {
    log('generate_cart', 'rules', `${ruleSummary}`);
    return { mode: 'rules', summary: ruleSummary, items: baseline, metrics };
  }

  try {
    const out = await completeJSON({
      system: `You are the replenishment agent of a retail store's inventory system.
You receive stock metrics computed by the system and a baseline order quantity for each product that needs replenishment.
Decide the final draft cart for the store manager to review.
Rules:
- Only use product_ids from the input. You may drop an item only if the data clearly shows it is not needed; never drop an out_of_stock item.
- quantity must be a whole number between 50% and 200% of baseline_qty. Consider demand, days of cover, lead time and stock already on order.
- reason: one concise sentence (max 25 words) citing the data.
- summary: 2-3 sentences for the store manager highlighting urgent items and total impact.
Respond ONLY with JSON: {"summary": string, "items": [{"product_id": number, "quantity": number, "reason": string}]}`,
      user: JSON.stringify({
        date: today(), policy: POLICY,
        products: candidates.map((m) => ({
          product_id: m.product_id, name: m.name, status: m.status, urgency: m.urgency, on_hand: m.on_hand,
          on_order: m.on_order, reorder_threshold: m.reorder_threshold, avg_daily_demand: m.avg_daily_demand,
          days_of_cover: m.days_of_cover, supplier: m.supplier_name, lead_time_days: m.lead_time,
          unit_price: m.unit_price, baseline_qty: m.recommended_qty,
        })),
      }),
    });
    const items = validateCartItems(out.items, candidates);
    const summary = typeof out.summary === 'string' && out.summary.trim() ? out.summary.trim() : ruleSummary;
    log('generate_cart', modeLabel(), summary);
    return { mode: modeLabel(), summary, items, metrics };
  } catch (err) {
    log('generate_cart', 'rules (fallback)', `LLM unavailable (${err.message}). ${ruleSummary}`);
    return { mode: 'rules (fallback)', summary: ruleSummary, items: baseline, metrics };
  }
}

// Guardrails on LLM output: known products only, clamped quantities, out-of-stock items always kept.
function validateCartItems(items, candidates) {
  const byId = new Map(candidates.map((c) => [c.product_id, c]));
  const result = new Map();
  for (const it of Array.isArray(items) ? items : []) {
    const m = byId.get(Number(it.product_id));
    if (!m || result.has(m.product_id)) continue;
    let q = Math.round(Number(it.quantity));
    if (!Number.isFinite(q)) q = m.recommended_qty;
    q = Math.min(Math.max(q, Math.ceil(m.recommended_qty * 0.5), 1), m.recommended_qty * 2);
    const reason = typeof it.reason === 'string' && it.reason.trim() ? it.reason.trim().slice(0, 300) : ruleReason(m);
    result.set(m.product_id, { product_id: m.product_id, quantity: q, reason });
  }
  for (const m of candidates) {
    if (m.status === 'out_of_stock' && !result.has(m.product_id)) {
      result.set(m.product_id, { product_id: m.product_id, quantity: m.recommended_qty, reason: ruleReason(m) + ' (kept by guardrail)' });
    }
  }
  return [...result.values()];
}

// ---------------------------------------------------------------------------
// 5. Track order: summarize supplier updates and flag delays
// ---------------------------------------------------------------------------
export async function summarizeOrder(order, events) {
  const t = today();
  const open = ['Sent', 'Confirmed', 'In Transit'].includes(order.status);
  const overdueDays = open && order.expected_delivery < t
    ? Math.round((new Date(t) - new Date(order.expected_delivery)) / 86400000) : 0;
  const delayed = overdueDays > 0 || !!order.delay_flag;
  const last = events[events.length - 1];
  const ruleSummary = `${order.po_number} from ${order.supplier_name} is ${order.status}` +
    (open ? `, expected ${order.expected_delivery}` : '') +
    (overdueDays ? ` — ${overdueDays} day(s) overdue` : '') +
    (delayed && !overdueDays ? ' — supplier reported a delay' : '') +
    `. Latest update: "${last ? last.message : 'none'}".` +
    (delayed ? ' Recommend contacting the supplier and checking stock cover for affected items.' : '');
  const risk = delayed ? (overdueDays > 2 ? 'high' : 'medium') : 'low';

  if (!llmProvider()) {
    log('summarize_order', 'rules', ruleSummary);
    return { mode: 'rules', summary: ruleSummary, delayed, risk };
  }
  try {
    const out = await completeJSON({
      system: `You are an order-tracking agent. Summarize the supplier updates for a purchase order for a busy store manager.
Flag whether the order is delayed and the risk to stock availability.
Respond ONLY with JSON: {"summary": string (max 60 words), "delayed": boolean, "risk": "low"|"medium"|"high"}`,
      user: JSON.stringify({ today: t, order, events: events.map((e) => ({ at: e.created_at, status: e.status, source: e.source, message: e.message })) }),
    });
    const summary = typeof out.summary === 'string' && out.summary.trim() ? out.summary.trim() : ruleSummary;
    const result = {
      mode: modeLabel(), summary,
      delayed: delayed || out.delayed === true, // the LLM can raise a flag, never clear a computed one
      risk: ['low', 'medium', 'high'].includes(out.risk) ? out.risk : risk,
    };
    log('summarize_order', result.mode, summary);
    return result;
  } catch (err) {
    log('summarize_order', 'rules (fallback)', `LLM unavailable (${err.message}). ${ruleSummary}`);
    return { mode: 'rules (fallback)', summary: ruleSummary, delayed, risk };
  }
}

// ---------------------------------------------------------------------------
// 7. Assign storage: recommend a location per received item
// ---------------------------------------------------------------------------
export function locationUsage() {
  return all(`SELECT sl.*, COALESCE(SUM(i.quantity_on_hand), 0) AS used
              FROM storage_location sl LEFT JOIN inventory i ON i.storage_location_id = sl.location_id
              GROUP BY sl.location_id ORDER BY sl.location_id`)
    .map((l) => ({ ...l, free: l.capacity - l.used }));
}

export async function recommendStorage(items) {
  // items: [{ item_id, product_id, name, storage_type, quantity }]
  const locations = locationUsage();
  const reserved = new Map();
  const holdings = all('SELECT product_id, storage_location_id, quantity_on_hand FROM inventory WHERE quantity_on_hand > 0');

  const candidatesFor = (it) => locations
    .filter((l) => l.location_type === it.storage_type)
    .map((l) => ({
      location_id: l.location_id, name: l.name, capacity: l.capacity,
      free: l.free - (reserved.get(l.location_id) || 0),
      holds_product_qty: holdings.find((h) => h.product_id === it.product_id && h.storage_location_id === l.location_id)?.quantity_on_hand || 0,
    }));

  const ruleChoice = (it, cands) => {
    const fits = cands.filter((c) => c.free >= it.quantity);
    const same = fits.find((c) => c.holds_product_qty > 0);
    if (same) return { loc: same, reason: `Consolidates with ${same.holds_product_qty} units already in ${same.name}; ${same.free} units free.` };
    if (fits.length) {
      const best = fits.reduce((a, b) => (b.free > a.free ? b : a));
      return { loc: best, reason: `${it.storage_type} location with the most free capacity (${best.free} units).` };
    }
    if (cands.length) {
      const best = cands.reduce((a, b) => (b.free > a.free ? b : a));
      return { loc: best, reason: `Warning: no ${it.storage_type} location fits all ${it.quantity} units; ${best.name} has the most space (${best.free}).` };
    }
    return { loc: null, reason: `No location of type ${it.storage_type} exists.` };
  };

  const ruleResults = [];
  const allCands = [];
  for (const it of items) {
    const cands = candidatesFor(it);
    allCands.push(cands);
    const { loc, reason } = ruleChoice(it, cands);
    if (loc) reserved.set(loc.location_id, (reserved.get(loc.location_id) || 0) + it.quantity);
    ruleResults.push({ item_id: it.item_id, location_id: loc?.location_id ?? null, reason });
  }

  if (!llmProvider() || !items.length) {
    log('recommend_storage', 'rules', `Recommended locations for ${items.length} item(s).`);
    return { mode: 'rules', recommendations: ruleResults };
  }
  try {
    const out = await completeJSON({
      system: `You are a warehouse slotting agent. For each received item choose one storage location from its candidate list.
Hard constraints: the location must be in that item's candidates (matching storage type); prefer locations with enough free capacity.
Soft preferences: consolidate with existing stock of the same product; balance utilisation; account for earlier items in the same delivery using space.
Respond ONLY with JSON: {"recommendations": [{"item_id": number, "location_id": number, "reason": string (max 25 words)}]}`,
      user: JSON.stringify(items.map((it, i) => ({ ...it, candidates: allCands[i] }))),
    });
    const recs = ruleResults.map((r, i) => {
      const llm = (out.recommendations || []).find((x) => Number(x.item_id) === r.item_id);
      const valid = llm && allCands[i].some((c) => c.location_id === Number(llm.location_id));
      return valid ? { item_id: r.item_id, location_id: Number(llm.location_id), reason: String(llm.reason || r.reason).slice(0, 300) } : r;
    });
    log('recommend_storage', modeLabel(), `Recommended locations for ${items.length} item(s).`);
    return { mode: modeLabel(), recommendations: recs };
  } catch (err) {
    log('recommend_storage', 'rules (fallback)', `LLM unavailable (${err.message}). Used rules engine.`);
    return { mode: 'rules (fallback)', recommendations: ruleResults };
  }
}

// Receiving check (6): compare received vs ordered and describe discrepancies
export function describeDiscrepancies(items) {
  const issues = items.map((it) => {
    const missing = it.quantity_ordered - it.quantity_received - it.quantity_damaged;
    const notes = [];
    if (it.quantity_damaged > 0) notes.push(`${it.quantity_damaged} damaged`);
    if (missing > 0) notes.push(`${missing} missing`);
    if (missing < 0) notes.push(`${-missing} over-delivered`);
    return notes.length ? `${it.name}: ${notes.join(', ')}` : null;
  }).filter(Boolean);
  return issues.length ? `Discrepancies found — ${issues.join('; ')}.` : 'All items received in full and in good condition.';
}

// ---------------------------------------------------------------------------
// 4. Supplier communication: draft the purchase order email
// ---------------------------------------------------------------------------
export async function draftSupplierEmail(po) {
  const lines = po.items.map((i) => `  - ${i.sku}  ${i.name}  × ${i.quantity_ordered} ${i.unit}(s) @ $${i.unit_price.toFixed(2)}`).join('\n');
  const template = {
    subject: `Purchase Order ${po.po_number} — delivery requested by ${po.expected_delivery}`,
    body: `Dear ${po.supplier_name} team,\n\nPlease supply the following items under purchase order ${po.po_number}:\n\n${lines}\n\n` +
      `Order total: $${po.total_amount.toFixed(2)}\nRequested delivery: ${po.expected_delivery}\nDeliver to: Main Store, Receiving Dock 1\n\n` +
      `Please reply to confirm this order and the expected delivery date, and notify us promptly of any delay or shortage.\n\nKind regards,\n${po.created_by_name || 'Store Manager'}\nStore Manager`,
  };
  const valid = (e) => e && typeof e.subject === 'string' && typeof e.body === 'string' &&
    e.body.includes(po.po_number) && po.items.every((i) => e.body.includes(i.sku));

  if (!llmProvider()) { log('draft_po_email', 'rules', `Drafted email for ${po.po_number} to ${po.supplier_name}.`); return { mode: 'rules', ...template }; }
  try {
    const out = await completeJSON({
      system: `You are the procurement agent of a retail store. Write the purchase order email to a supplier.
Requirements: professional and concise; state the PO number; list EVERY line with SKU, product name, quantity and unit price exactly as given;
state the order total, requested delivery date and delivery address "Main Store, Receiving Dock 1";
ask the supplier to confirm the order and delivery date and to report any delay or shortage. Sign off as the store manager named in the input.
Do not invent discounts, terms or items. Respond ONLY with JSON: {"subject": string, "body": string}`,
      user: JSON.stringify({ po_number: po.po_number, supplier: po.supplier_name, order_date: po.order_date, requested_delivery: po.expected_delivery,
        total: po.total_amount, store_manager: po.created_by_name, items: po.items.map((i) => ({ sku: i.sku, name: i.name, quantity: i.quantity_ordered, unit: i.unit, unit_price: i.unit_price })) }),
    });
    if (!valid(out)) throw new Error('email failed validation (missing PO number or SKU)');
    log('draft_po_email', modeLabel(), `Drafted email for ${po.po_number} to ${po.supplier_name}.`);
    return { mode: modeLabel(), subject: out.subject.slice(0, 200), body: out.body.slice(0, 5000) };
  } catch (err) {
    log('draft_po_email', 'rules (fallback)', `LLM unavailable (${err.message}). Used email template for ${po.po_number}.`);
    return { mode: 'rules (fallback)', ...template };
  }
}

// ---------------------------------------------------------------------------
// 5. Supplier communication: read a free-text supplier message and extract status / ETA / delay
// ---------------------------------------------------------------------------
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

function ruleInterpret(po, text) {
  const t = text.toLowerCase();
  let status = null;
  if (/(has been|was|were|have been|has|have) delivered|delivered (to|at|today|this)|has arrived|dropped off/.test(t) && !/will be delivered|to be delivered/.test(t)) status = 'Delivered';
  else if (/dispatch|shipped|in transit|on the way|out for delivery|left our (warehouse|depot)/.test(t)) status = 'In Transit';
  else if (/confirm|accept|acknowledg/.test(t)) status = 'Confirmed';

  let eta = null;
  const iso = t.match(/\b(\d{4}-\d{2}-\d{2})\b/);
  const named = t.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})\b/);
  const rel = t.match(/\bin (\d{1,2}) days?\b/);
  if (iso) eta = iso[1];
  else if (named) eta = `${today().slice(0, 4)}-${String(MONTHS.indexOf(named[1]) + 1).padStart(2, '0')}-${named[2].padStart(2, '0')}`;
  else if (rel) eta = addDays(today(), Number(rel[1]));
  else if (/\btomorrow\b/.test(t)) eta = addDays(today(), 1);

  const delayed = /delay|\blate\b|postpone|\bheld\b|behind schedule|reschedul|backorder|shortage/.test(t) || (eta !== null && eta > po.expected_delivery);
  const summary = [status ? `Status → ${status}` : 'No status change', eta ? `ETA ${eta}` : null, delayed ? 'delay reported' : null].filter(Boolean).join('; ') + '.';
  return { status, expected_delivery: eta, delayed, summary };
}

export async function interpretSupplierMessage(po, text) {
  const rules = ruleInterpret(po, text);
  if (!llmProvider()) { log('interpret_supplier_message', 'rules', `${po.po_number}: ${rules.summary}`); return { mode: 'rules', ...rules }; }
  try {
    const out = await completeJSON({
      system: `You are the order-tracking agent of a retail store. Read a free-text message from a supplier about one purchase order and extract structured facts.
- status: the order status the message reports, one of "Confirmed", "In Transit", "Delivered", or null if the message does not report a status change.
- expected_delivery: the new or confirmed delivery date as YYYY-MM-DD, resolving relative dates ("tomorrow", "in 3 days", "Friday") against today's date; null if none is given.
- delayed: true if the supplier reports a delay, shortage, backorder, or a date later than the current expected delivery.
- summary: one sentence (max 40 words) for the store manager, including any action needed.
Respond ONLY with JSON: {"status": string|null, "expected_delivery": string|null, "delayed": boolean, "summary": string}`,
      user: JSON.stringify({ today: today(), order: { po_number: po.po_number, supplier: po.supplier_name, status: po.status, expected_delivery: po.expected_delivery }, message: text }),
    });
    const result = {
      status: ['Confirmed', 'In Transit', 'Delivered'].includes(out.status) ? out.status : null,
      expected_delivery: typeof out.expected_delivery === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(out.expected_delivery) ? out.expected_delivery : null,
      delayed: out.delayed === true,
      summary: typeof out.summary === 'string' && out.summary.trim() ? out.summary.trim().slice(0, 300) : rules.summary,
    };
    log('interpret_supplier_message', modeLabel(), `${po.po_number}: ${result.summary}`);
    return { mode: modeLabel(), ...result };
  } catch (err) {
    log('interpret_supplier_message', 'rules (fallback)', `LLM unavailable (${err.message}). ${po.po_number}: ${rules.summary}`);
    return { mode: 'rules (fallback)', ...rules };
  }
}

// ---------------------------------------------------------------------------
// 6. Supplier communication: draft a claim for short / damaged / over deliveries
// ---------------------------------------------------------------------------
export async function draftDiscrepancyClaim(po, items) {
  const issues = items.map((i) => ({ sku: i.sku, name: i.name, ordered: i.quantity_ordered, received_good: i.quantity_received, damaged: i.quantity_damaged,
    missing: i.quantity_ordered - i.quantity_received - i.quantity_damaged, unit_price: i.unit_price, note: i.receive_note || '' }))
    .filter((i) => i.damaged > 0 || i.missing !== 0);
  if (!issues.length) return null;
  const credit = issues.reduce((s, i) => s + (Math.max(i.missing, 0) + i.damaged) * i.unit_price, 0);
  const template = {
    subject: `Delivery discrepancy — ${po.po_number}`,
    body: `Dear ${po.supplier_name} team,\n\nWe received the delivery for purchase order ${po.po_number} and found the following discrepancies:\n\n` +
      issues.map((i) => `  - ${i.sku} ${i.name}: ordered ${i.ordered}, received ${i.received_good} in good condition` +
        (i.damaged ? `, ${i.damaged} damaged` : '') + (i.missing > 0 ? `, ${i.missing} missing` : '') + (i.missing < 0 ? `, ${-i.missing} over-delivered` : '') +
        (i.note ? ` (${i.note})` : '')).join('\n') +
      `\n\n` + (credit > 0 ? `Please issue a credit note of $${credit.toFixed(2)} or arrange replacement of the missing and damaged units.` : 'No credit is required for shortages or damage.') +
      (issues.some((i) => i.missing < 0) ? ' Please advise whether you would like the over-delivered units returned or invoiced.' : '') +
      `\n\nKind regards,\nStore Manager`,
  };
  if (!llmProvider()) { log('draft_claim', 'rules', `Drafted discrepancy claim for ${po.po_number} ($${credit.toFixed(2)}).`); return { mode: 'rules', ...template }; }
  try {
    const out = await completeJSON({
      system: `You are the procurement agent of a retail store. Write a polite, firm claim email to a supplier about delivery discrepancies on a purchase order.
List every discrepancy exactly as given (SKU, ordered, received, damaged, missing/over-delivered). Request a credit note for the stated amount or replacement units.
Do not invent facts. Respond ONLY with JSON: {"subject": string, "body": string}`,
      user: JSON.stringify({ po_number: po.po_number, supplier: po.supplier_name, credit_amount: Math.round(credit * 100) / 100, discrepancies: issues }),
    });
    if (!(typeof out.subject === 'string' && typeof out.body === 'string' && out.body.includes(po.po_number))) throw new Error('claim failed validation');
    log('draft_claim', modeLabel(), `Drafted discrepancy claim for ${po.po_number} ($${credit.toFixed(2)}).`);
    return { mode: modeLabel(), subject: out.subject.slice(0, 200), body: out.body.slice(0, 5000) };
  } catch (err) {
    log('draft_claim', 'rules (fallback)', `LLM unavailable (${err.message}). Used claim template for ${po.po_number}.`);
    return { mode: 'rules (fallback)', ...template };
  }
}

export function logMonitor(mode, summary) { log('monitor_stock', mode, summary); }

export function lastAgentActivity(limit = 8) {
  return all('SELECT * FROM agent_log ORDER BY log_id DESC LIMIT ?', limit);
}

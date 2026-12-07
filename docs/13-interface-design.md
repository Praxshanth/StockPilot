# Deliverable 13 — Interface Design

The interfaces were designed and built as a working web application (Deliverable 17) using an AI "vibe coding" tool (Claude Code). The screenshots below are from the running prototype. Two roles use the system: **Store Manager** (all screens) and **Warehouse Staff** (no Replenishment screen).

**Design principles**
- **Navigation:** a sidebar grouped by function (Overview, Procurement, Warehouse, System), with live counts (cart lines, delayed orders, deliveries waiting).
- **Process step labels:** each screen states which process steps it supports (e.g. *Steps 6–9*).
- **AI output is always marked:** purple "AI agent" panels, with the engine shown (LLM or rules engine), so users know what was machine-generated.
- **Human decisions are explicit:** Approve, Reject, Cancel and Reset need a confirmation dialog.
- **Status uses text and colour together:** never colour alone (green = OK/completed, amber = action needed, red = out of stock/delayed, purple = AI).

---

## 13.1 Sign-in
![Sign-in](images/01-login.png)
Split layout: product message on the left; sign-in and one-click demo accounts for both roles on the right.

## 13.2 Dashboard (UC-10; Step 1 Monitor stock)
![Dashboard](images/02-dashboard.png)
- **KPI tiles:** products tracked, low stock, out of stock, open POs (delayed count), inventory value.
- **Order pipeline:** orders at each stage.
- **Stock cover vs. lead time chart:** bars show days of cover, ticks show supplier lead time; a ⚠ marks items that will run out before a new delivery can arrive.
- **Needs attention:** delayed orders, deliveries at the dock, replenishment needs.
- **Reorder recommendations table** with *Add to cart*, stock value by category, and the AI activity feed.

## 13.3 Inventory
![Inventory](images/03-inventory.png)
- **Product table:** searchable and filterable (All / Needs reorder / Low / Out of stock), showing on hand, threshold, average demand, days of cover, on order and storage locations.
- **"Sell" simulator:** records sales; the monitoring agent reacts.
- **Storage location table:** capacity utilisation bars.

## 13.4 Replenishment cart (UC-1, UC-2; Steps 2–3)
![Replenishment cart](images/04-cart.png)
- **AI recommendation panel:** shows which engine produced the cart; a badge appears when the agent created the cart automatically (low stock or scheduled check).
- **Editable order quantities:** the difference vs. the AI suggestion is shown (e.g. "+10 vs AI"), with the agent's reason per line.
- **Totals bar:** line items, units, number of POs, order total; Reject, Save and **Approve & place orders** with confirmation.

## 13.5 Order tracking with AI-written PO email (UC-3, UC-4; Steps 4–5)
![PO email](images/05-order-po-email.png)
- **Filters:** Open, Delayed, Closed, All.
- **Order detail:** key facts, progress tracker (Sent → Stored), and the **purchase order email written by the AI agent**.

## 13.6 Supplier inbox: AI interprets a supplier message (UC-4)
![Supplier message](images/06-order-supplier-message.png)
- **Supplier inbox:** staff paste a supplier email; the agent extracts status, ETA ("in 2 days" → a date) and delay, and updates the order.
- **Timeline:** shows the original message and the AI interpretation.

## 13.7 Receiving (UC-5; Step 6)
![Receiving](images/07-receiving.png)
- **Work queue cards.**
- **Line-by-line entry:** good and damaged units, with a live check (*Matches PO / Short / Over / Damaged*).

## 13.8 Put-away (UC-6, UC-7; Steps 7–9)
![Put-away](images/08-putaway.png)
- **AI recommended location and reason per line:** the dropdown lists only locations in the correct temperature zone, with free capacity.
- **Barcode field** with a scan button, a **Confirm** button, and a progress count ("0 / 2 stored").

## 13.9 Discrepancy claim drafted by the AI (UC-8)
![Claim](images/09-claim.png)
After a short delivery, the agent's claim email is attached to the order, and the timeline shows the goods-in check, the claim and the storage recommendations.

## 13.10 Activity & audit (UC-10)
![Activity](images/10-activity.png)
Tabs show the **AI agent log** (task, engine, output) and the **inventory ledger** (sales and receipts, with signed quantities, reference and user). The manager can reset the demo data here.

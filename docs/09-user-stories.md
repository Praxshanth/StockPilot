# Deliverable 9 — Functional Specification Document (User Stories)

*(Numbering follows the project brief, which has no item 8.)*

**Format:** *As a ⟨role⟩, I want ⟨capability⟩ so that ⟨benefit⟩.* Each story has acceptance criteria in **Given / When / Then** form, a MoSCoW priority, and the component that delivers it: **AI** = agentic AI, **IH** = in-house system, **AI+IH** = agent proposes, in-house system validates/executes. Status ✅ = implemented in the prototype (Deliverable 17).

## Epic E1 — Monitor stock and raise purchase requests

| ID | User story | Acceptance criteria | Pri | By | Status |
|---|---|---|---|---|---|
| US-01 | As a **store manager**, I want stock levels, demand and open orders monitored automatically **after every sale and periodically**, so that I never have to check stock manually. | **Given** a sale drops an item to or below its reorder point, **when** the sale is recorded, **then** the agent adds the item to the draft cart (creating one if none exists). **Given** the scheduled interval elapses, **then** the agent runs the same check and logs it. | M | AI+IH | ✅ |
| US-02 | As a **store manager**, I want the agent to **draft a replenishment cart** with a quantity for each item, so that I don't have to calculate order quantities. | **Given** items at/below reorder point, **when** the agent runs, **then** a Draft cart lists each item with a quantity covering lead time + 7 days + 3 safety days, net of stock already on order. Items covered by open orders are excluded. | M | AI | ✅ |
| US-03 | As a **store manager**, I want **a reason for every recommended line** and a short summary, so that I can trust or challenge the AI. | **Then** each line shows a reason citing stock, threshold/days of cover, lead time and demand; the cart shows an AI summary and which engine produced it. | M | AI | ✅ |
| US-04 | As a **store manager**, I want **guardrails on AI quantities**, so that a wrong AI answer cannot cause a huge or missing order. | **Given** the LLM returns a quantity outside 50–200% of the computed baseline, **then** it is clamped; **given** it omits an out-of-stock item, **then** the item is re-added; unknown products are ignored. | M | IH | ✅ |

## Epic E2 — Review, approve and place orders

| ID | User story | Acceptance criteria | Pri | By | Status |
|---|---|---|---|---|---|
| US-05 | As a **store manager**, I want to **edit quantities, remove or add items** in the draft, so that the final order reflects my judgement. | **When** I change a quantity, **then** subtotal/total update and the difference vs. AI is shown; quantities must be whole numbers > 0. | M | IH | ✅ |
| US-06 | As a **store manager**, I want to **approve or reject** the cart, so that nothing is ordered without my consent. | **When** I approve and confirm, **then** POs are created; **when** I reject, **then** no PO is created; an approved cart can no longer be edited. | M | IH | ✅ |
| US-07 | As a **store manager**, I want **one purchase order per supplier** created automatically, so that each supplier gets only its items. | **Then** each PO has status Sent, ETA = today + supplier lead time, correct total; creation is all-or-nothing. | M | IH | ✅ |
| US-08 | As a **store manager**, I want the agent to **write and send the PO email** to each supplier, so that I don't type orders. | **Then** each PO has an email that contains the PO number, every SKU and quantity, total, delivery date and address; emails failing this check are replaced by a template. | M | AI+IH | ✅ |

## Epic E3 — Track orders

| ID | User story | Acceptance criteria | Pri | By | Status |
|---|---|---|---|---|---|
| US-09 | As a **store manager**, I want the agent to **read supplier emails** and update the order, so that I don't monitor the inbox. | **Given** a free-text supplier message, **when** it is processed, **then** status (only forward), ETA (valid date) and summary are updated and both the message and the AI interpretation appear in the timeline. | M | AI+IH | ✅ |
| US-10 | As a **store manager**, I want **delayed orders flagged** on the dashboard, so that I can act before shelves empty. | **Given** a supplier reports a delay, or a later ETA, or the ETA passes while the order is open, **then** the order shows *Delayed* in the list, detail, sidebar count and dashboard alerts. | M | AI+IH | ✅ |
| US-11 | As a **store manager**, I want an **AI summary of an order's history**, so that I understand its situation in seconds. | **When** I click *AI summary*, **then** a ≤ 60-word summary with status, ETA, overdue days and recommended action is shown. | S | AI | ✅ |
| US-12 | As a **store manager**, I want to **cancel** an order that hasn't shipped, so that I can correct mistakes. | Allowed only in Sent/Confirmed; a timeline event records who cancelled. | C | IH | ✅ |

## Epic E4 — Receive, store and update inventory

| ID | User story | Acceptance criteria | Pri | By | Status |
|---|---|---|---|---|---|
| US-13 | As **warehouse staff**, I want a **work queue** of deliveries to receive and to store, so that I know what to do next. | Orders with status Delivered (*to receive*) and Received (*to store*) are listed. | M | IH | ✅ |
| US-14 | As **warehouse staff**, I want to **record received and damaged quantities** with a live check against the PO, so that discrepancies are captured. | Each line shows *Matches PO / Short n / Over n / n damaged* as I type; values must be integers ≥ 0. | M | IH | ✅ |
| US-15 | As a **store manager**, I want the agent to **draft a claim** to the supplier for short/damaged deliveries, so that we recover the money. | **Given** any discrepancy, **then** a claim email listing each line and the credit amount is stored on the PO. | S | AI | ✅ |
| US-16 | As **warehouse staff**, I want a **recommended storage location** for each item, so that I put stock away correctly and quickly. | Recommendation is in the product's temperature zone, consolidates with existing stock when it fits, otherwise uses the location with most free space; reason shown. | M | AI | ✅ |
| US-17 | As **warehouse staff**, I want to **confirm storage by scanning the barcode**, so that the right product goes to the right place. | Wrong SKU, wrong zone or insufficient capacity are rejected with a message. | M | IH | ✅ |
| US-18 | As a **store manager**, I want **inventory updated instantly** when storage is confirmed, so that the dashboard is always accurate. | Stock and a receipt transaction are written in one transaction; when all lines are stored the PO becomes Completed. | M | IH | ✅ |

## Epic E5 — Security, visibility and resilience

| ID | User story | Acceptance criteria | Pri | By | Status |
|---|---|---|---|---|---|
| US-19 | As a **user**, I want to **sign in with my own account**, and functions limited by role, so that actions are attributable and controlled. | Wrong password → error; warehouse staff cannot generate/approve carts (HTTP 403). | M | IH | ✅ |
| US-20 | As a **store manager**, I want a **dashboard** with KPIs, order pipeline, stock-cover chart and alerts, so that I see the situation at a glance. | Dashboard shows products, low/out-of-stock counts, open & delayed orders, inventory value, pipeline by stage, cover-vs-lead-time chart. | M | IH | ✅ |
| US-21 | As a **store manager**, I want an **audit trail** of every AI action and stock movement, so that I can review and explain decisions. | Activity page lists agent runs (task, engine, output) and the inventory ledger. | S | IH | ✅ |
| US-22 | As a **store manager**, I want the system to **keep working if the AI service is unavailable**, so that operations never stop. | Every agent task falls back to rules/templates; logged as "rules (fallback)". | S | IH | ✅ |
| US-23 | As a **store manager**, I want the agent to connect to the **real supplier mailbox / EDI**, so that no copy-paste is needed. | Incoming mail for a PO is processed automatically. | C | AI+IH | Backlog |
| US-24 | As a **store manager**, I want **seasonality-aware forecasting**, so that quantities anticipate peaks. | Forecast uses seasonal history and promotions. | C | AI | Backlog |

## Non-functional requirements
| ID | Requirement |
|---|---|
| NFR-1 | Every AI output is validated before it changes data; invalid output never blocks the process (fallback). |
| NFR-2 | Stock and order updates are atomic (database transactions); quantities cannot go negative (CHECK constraints). |
| NFR-3 | Only inventory data is sent to the LLM; passwords are stored as salted scrypt hashes. |
| NFR-4 | Pages load in < 1 s for a store of a few thousand SKUs; agent tasks complete in < 60 s (LLM timeout). |
| NFR-5 | UI usable on desktop and tablet widths; status never conveyed by colour alone. |

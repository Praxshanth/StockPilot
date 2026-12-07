# Deliverable 5 — Process Model: Use-Case Diagram and Use-Case Descriptions

## 5.1 Use-case diagram

```mermaid
flowchart LR
  SM(["👤 Store Manager"])
  WS(["👤 Warehouse Staff"])
  AG(["🤖 AI Agent"])
  SUP(["🏭 Supplier"])
  TMR(["⏱ Timer / POS"])

  subgraph B["Agentic AI-assisted Inventory Management System"]
    UC1([UC-1 Monitor stock and<br/>generate replenishment cart])
    UC2([UC-2 Review and approve<br/>purchase request])
    UC3([UC-3 Place purchase order])
    UC4([UC-4 Track order /<br/>process supplier message])
    UC5([UC-5 Receive delivery])
    UC6([UC-6 Assign and confirm storage])
    UC7([UC-7 Update inventory])
    UC8([UC-8 Draft discrepancy claim])
    UC9([UC-9 Sign in])
    UC10([UC-10 View dashboard and audit trail])
    UC11([UC-11 Cancel order])
  end

  TMR --- UC1
  AG --- UC1
  SM --- UC2
  SM --- UC10
  SM --- UC11
  AG --- UC3
  SUP --- UC3
  SUP --- UC4
  AG --- UC4
  WS --- UC5
  WS --- UC6
  AG --- UC6
  AG --- UC8
  SUP --- UC8
  WS --- UC10
  UC2 -. "«include»" .-> UC3
  UC6 -. "«include»" .-> UC7
  UC8 -. "«extend» (if discrepancy)" .-> UC5
  UC2 -. "«include»" .-> UC9
  UC5 -. "«include»" .-> UC9
```

**Actors.** *Store Manager* and *Warehouse Staff* are primary human actors. The *AI Agent* is a system actor (the LLM-backed agent acting on the system's behalf). The *Supplier* is an external secondary actor reached by email. *Timer/POS* starts monitoring periodically or on each sale.

---

## 5.2 Use-case descriptions (critical business processes)

### UC-1 Monitor stock and generate replenishment cart
| Field | Description |
|---|---|
| **ID / Importance** | UC-1 / High |
| **Primary actor** | AI Agent (triggered by Timer or POS sale; manager may also trigger manually) |
| **Stakeholders & interests** | Store Manager — no stock-outs, no excess stock, minimal effort. Customers — items available. Finance — working capital |
| **Brief description** | The agent analyzes stock, demand and open orders and prepares a draft replenishment cart with explained quantities |
| **Trigger** | Scheduled time reached (default hourly); or a sale drops an item to/below its reorder point; or manager clicks *Run AI analysis* |
| **Type** | Temporal / external |
| **Relationships** | Association: AI Agent, Timer/POS. Include: — . Extend: — |
| **Normal flow** | 1. System gathers inventory on hand, 30-day sales, open purchase orders and supplier lead times for every product. 2. System computes average daily demand, days of cover, reorder point and target level. 3. System identifies products whose stock position (on hand + on order) is at or below the reorder point and computes a baseline quantity. 4. AI Agent reviews the candidates and returns, for each, an order quantity and reason, plus a summary for the manager. 5. System validates the agent's output (guardrails). 6. If no draft cart exists, system creates a new draft cart; otherwise it adds newly needed products to the existing draft. 7. System logs the agent run. 8. Draft cart appears on the manager's dashboard. |
| **Alternate / exceptional flows** | 3a. No product needs replenishment → use case ends (scheduled check is logged). 4a. LLM unavailable / invalid response → rules engine supplies quantities and reasons; mode logged as "rules (fallback)". 5a. Agent quantity outside 50–200% of baseline → clamped. 5b. Agent omits an out-of-stock product → system re-adds it. |

### UC-2 Review and approve purchase request
| Field | Description |
|---|---|
| **ID / Importance** | UC-2 / High |
| **Primary actor** | Store Manager |
| **Stakeholders & interests** | Manager — control over spending. Finance — approved spend only |
| **Brief description** | The manager reviews the AI-drafted cart, modifies it if needed, and approves or rejects it |
| **Trigger** | Draft cart available |
| **Type** | External |
| **Relationships** | Association: Store Manager. Include: UC-3 Place purchase order, UC-9 Sign in |
| **Normal flow** | 1. Manager opens *Replenishment*. 2. System shows each line: product, supplier, AI-suggested quantity, order quantity, unit price, subtotal, reason; plus AI summary and totals. 3. Manager adjusts quantities or removes lines (S-1). 4. Manager selects *Approve & place orders* and confirms. 5. System saves changes and performs UC-3. 6. Cart status becomes *Approved*. |
| **Sub-flows** | S-1 Modify: manager enters a new whole-number quantity > 0 or removes a line; subtotals and total update. |
| **Alternate / exceptional flows** | 4a. Manager rejects → cart *Rejected*, no POs. 3a. Invalid quantity → error, no change. 4b. Cart empty → approval refused. 4c. Cart no longer Draft (already approved) → edit refused. |

### UC-3 Place purchase order
| Field | Description |
|---|---|
| **ID / Importance** | UC-3 / High |
| **Primary actor** | Inventory System (included by UC-2); AI Agent writes the email |
| **Secondary actor** | Supplier |
| **Normal flow** | 1. System groups approved lines by supplier. 2. For each supplier, system creates a PO (order date today, expected delivery = today + supplier lead time, status *Sent*) and its lines, and computes the total — all in one transaction. 3. AI Agent writes the PO email (PO number, every SKU and quantity, total, delivery date and address). 4. System validates the email contains the PO number and every SKU, stores it and sends it to the supplier. 5. System records *Sent* events. |
| **Alternate flows** | 2a. Database error → whole transaction rolled back; no partial orders. 4a. Email fails validation or LLM unavailable → standard email template used. |

### UC-4 Track order / process supplier message
| Field | Description |
|---|---|
| **ID / Importance** | UC-4 / High |
| **Primary actor** | AI Agent; **Secondary**: Supplier, Store Manager |
| **Brief description** | The agent reads a free-text supplier message and the system updates the order's status, ETA and delay flag |
| **Trigger** | Supplier message received (pasted or simulated in the prototype) |
| **Normal flow** | 1. Supplier message arrives for an open PO (*Sent, Confirmed, In Transit*). 2. AI Agent extracts reported status, expected delivery date, delay indicator and a one-sentence summary. 3. System validates: status may only move forward; ETA must be a valid date not before the order date. 4. System updates status, ETA, delay flag and AI summary, and records the message and the interpretation in the order timeline. 5. Delayed orders are highlighted on the dashboard and order list. |
| **Alternate flows** | 1a. Message empty or > 4000 characters → rejected. 1b. Order already delivered/closed → rejected. 2a. LLM unavailable → keyword/date rules interpret the message. 3a. Message reports a backward status → status unchanged, ETA/delay still applied. 4a. ETA later than current, or delay reported → delay flag set. |

### UC-5 Receive delivery
| Field | Description |
|---|---|
| **ID / Importance** | UC-5 / High |
| **Primary actor** | Warehouse Staff |
| **Relationships** | Include: UC-9. Extended by: UC-8 (when a discrepancy exists). Followed by UC-6 |
| **Precondition** | PO status *Delivered* |
| **Normal flow** | 1. Staff select the delivery from the work queue. 2. For each line, staff enter good units received, damaged units and an optional note; the screen shows *Matches PO / Short / Over / Damaged* live. 3. Staff confirm receipt. 4. System validates and saves quantities, sets PO status *Received*, and records a discrepancy statement. 5. System triggers AI storage recommendation (UC-6 step 1). |
| **Exceptional flows** | 3a. Negative / non-integer quantity → rejected. 3b. PO not *Delivered* → rejected. 4a. Discrepancy exists → UC-8 extends. |

### UC-6 Assign and confirm storage (includes UC-7 Update inventory)
| Field | Description |
|---|---|
| **ID / Importance** | UC-6 / High |
| **Primary actors** | AI Agent (assign), Warehouse Staff (confirm) |
| **Normal flow** | 1. For each received line the AI Agent recommends a location of the product's storage type: consolidate with existing stock of the same product if it fits, else the location with the most free capacity; earlier lines of the same delivery reserve space. 2. Staff go to the location, scan the item barcode and confirm (or choose another valid location). 3. System checks scanned SKU = product SKU, location zone = product storage type, free capacity ≥ quantity. 4. UC-7: in one transaction the system adds the quantity to inventory at that location, writes a *receipt* transaction, marks the line stored and records an event. 5. When every line is stored, PO status becomes *Completed* and the dashboard reflects the new stock. |
| **Alternate / exceptional flows** | 1a. LLM unavailable or proposes an invalid location → rules choice used. 1b. No location fits → best location recommended with a capacity warning. 3a. Barcode mismatch / wrong zone / insufficient capacity → confirmation refused, inventory unchanged. 1c. Line with 0 good units → marked stored automatically. |

### UC-8 Draft discrepancy claim
| Field | Description |
|---|---|
| **Primary actor** | AI Agent; **Secondary**: Supplier |
| **Trigger** | UC-5 records missing, damaged or over-delivered units |
| **Normal flow** | 1. System computes per-line missing/damaged/over quantities and the credit amount. 2. AI Agent writes a claim email listing each discrepancy and requesting a credit note or replacement. 3. System validates and stores the claim on the PO and records an event. |
| **Alternate flow** | 2a. LLM unavailable → claim template used. |

### Supporting use cases (brief)
- **UC-7 Update inventory** — included by UC-6; posts stock and receipt transaction atomically.
- **UC-9 Sign in** — username/password (salted hash); role determines available functions (Store Manager / Warehouse Staff).
- **UC-10 View dashboard and audit trail** — KPIs, order pipeline, stock-cover chart, alerts; AI agent log and inventory ledger.
- **UC-11 Cancel order** — manager cancels a PO that is *Sent* or *Confirmed*.

# Deliverable 3 — Business Process Model (BPMN)

The to-be **Replenish-to-Store** process is modelled in **BPMN 2.0**. There is one pool for the store, with four lanes: **AI Agent, Store Manager, Inventory System (in-house), Warehouse Staff**. The **Supplier** has its own pool and is reached by message flows (dashed). The model file [bpmn/replenish-to-store.bpmn](bpmn/replenish-to-store.bpmn) opens and can be edited in any BPMN tool, such as [bpmn.io](https://demo.bpmn.io) or Camunda Modeler.

![BPMN model: Replenish-to-Store](images/diagrams/bpmn-replenish-to-store.png)

**Notation used:**
- ⏱ Timer start event: hourly check, or a sale that drops stock low.
- ▭ Tasks: service tasks for the agent and system, user tasks for people, send/receive tasks for supplier communication.
- ◇ Exclusive gateways: *Replenishment needed?*, *Approve?*, *Delivered?*
- ○ End events.
- ⇢ Message flows: the purchase order email to the supplier, and the supplier's messages back.

## Process narrative

| # | Activity | Lane | BPMN type | Input → Output | Business rule |
|---|---|---|---|---|---|
| 0 | Timer / low-stock event | AI Agent | Start event (timer, conditional) | Schedule (e.g. hourly) or a sale that drops an item below its reorder point | Both triggers required by the brief |
| 1 | Monitor stock and demand | AI Agent | Service task | Inventory, 30-day sales, open POs, lead times → stock metrics | Days of cover = on hand ÷ avg daily demand |
| ◇ | Replenishment needed? | AI Agent | Exclusive gateway | Stock position ≤ reorder point? | Reorder point = max(threshold, demand × (lead time + 3 safety days)) |
| 2 | Generate replenishment cart | AI Agent | Service task (LLM) | Metrics → draft cart with quantities + reasons | Quantity covers lead time + 7 days + 3 safety days, net of stock on order |
| 3 | Review cart / ◇ Approve? | Store Manager | User task + gateway | Draft → approved / modified / rejected | Nothing is ordered without approval |
| 4 | Create one PO per supplier | Inventory System | Service task | Approved cart → POs (status *Sent*), ETA = today + lead time | Atomic transaction |
| 5 | Write PO email | AI Agent | Send task (LLM) | PO → email to supplier | Must list every SKU and quantity exactly |
| 6 | Process order & ship / send message | Supplier | External pool | PO email → confirmation, shipping, delay, delivery messages | — |
| 7 | Interpret supplier message | AI Agent | Receive task (LLM) | Free text → status, ETA, delay, summary | — |
| 8 | Validate & update | Inventory System | Service task | Interpretation → updated order | Status only moves forward; ETA must be a valid date |
| ◇ | Delivered? | Inventory System | Exclusive gateway | Loop until status *Delivered* | — |
| 9 | Receive items | Warehouse Staff | User task | Physical delivery → received & damaged quantities | Integers ≥ 0 |
| 10 | Check discrepancies & draft claim | AI Agent | Service task (LLM) | Ordered vs received → discrepancy statement + claim email | Claim only if shortage/damage/over-delivery |
| 11 | Recommend storage location | AI Agent | Service task (LLM) | Items, zones, capacity → location per item | Location zone must match product storage type |
| 12 | Scan barcode & confirm storage | Warehouse Staff | User task | Recommendation → confirmed location | Scanned SKU must match; capacity must suffice |
| 13 | Update inventory & dashboard | Inventory System | Service task | Confirmation → stock level, receipt transaction, PO *Completed* | Atomic transaction |

## Purchase order life-cycle

```mermaid
stateDiagram-v2
  [*] --> Sent: Manager approves cart
  Sent --> Confirmed: Supplier confirms
  Sent --> InTransit: Supplier ships
  Confirmed --> InTransit: Supplier ships
  InTransit --> Delivered: Supplier delivers
  Sent --> Cancelled: Manager cancels
  Confirmed --> Cancelled: Manager cancels
  Delivered --> Received: Staff record quantities
  Received --> Completed: All lines stored
  Completed --> [*]
  Cancelled --> [*]
```

## As-is vs. to-be

| Aspect | As-is (manual) | To-be (agentic) |
|---|---|---|
| Detecting need | Manager notices empty shelves | Agent checks after every sale and on a schedule |
| Quantity | Experience / guesswork | Demand × (lead time + review + safety) − stock on order, explained |
| Purchase request | Manager writes list | Agent drafts cart; manager approves |
| PO to supplier | Manager types email | Agent writes and sends email |
| Supplier follow-up | Manager reads inbox | Agent reads messages, updates status/ETA, flags delays |
| Receiving | Paper delivery note | Line-by-line entry; agent states discrepancies and drafts claim |
| Put-away | Staff memory | Agent recommends location; system enforces zone and capacity; barcode confirmation |
| Records | End-of-day batch | Instant, transactional, audited |

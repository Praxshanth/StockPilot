# Deliverable 4 — Context Diagram

The context diagram shows the proposed system as a **single process (0)** and every external entity it exchanges data with. (Yourdon/DeMarco notation: the circle is the system, rectangles are external entities, labelled arrows are data flows.)

```mermaid
flowchart LR
  SM["Store Manager"]
  WS["Warehouse Staff"]
  SUP["Supplier"]
  LLM["LLM Service<br/>(e.g. Microsoft Copilot / Claude)"]
  POS["Point-of-Sale System"]
  SYS(("0<br/>Agentic AI-assisted<br/>Inventory Management<br/>System"))

  POS -- "Sales transactions" --> SYS
  SM -- "Login credentials" --> SYS
  SM -- "Cart edits, approval / rejection" --> SYS
  SM -- "Order cancellation" --> SYS
  SYS -- "Dashboard: stock status, alerts" --> SM
  SYS -- "Draft replenishment cart with reasons" --> SM
  SYS -- "Order status, AI summaries, delay alerts" --> SM

  WS -- "Received and damaged quantities, notes" --> SYS
  WS -- "Barcode scan, storage confirmation" --> SYS
  SYS -- "Receiving work queue" --> WS
  SYS -- "Storage location recommendation" --> WS

  SYS -- "Purchase order email" --> SUP
  SYS -- "Discrepancy claim email" --> SUP
  SUP -- "Confirmation, shipping, delay, delivery messages" --> SYS

  SYS -- "Prompts with stock metrics, messages, candidate locations" --> LLM
  LLM -- "Structured recommendations, emails, interpretations (JSON)" --> SYS
```

## Data flows

| # | Data flow | From → To | Content |
|---|---|---|---|
| 1 | Sales transactions | POS → System | Product, quantity sold, time (simulated in the prototype) |
| 2 | Login credentials | Manager/Staff → System | Username, password |
| 3 | Cart edits, approval/rejection | Manager → System | Cart line quantities, removals, decision |
| 4 | Dashboard / alerts | System → Manager | KPIs, items needing attention, delayed orders |
| 5 | Draft replenishment cart | System → Manager | Products, recommended quantities, reasons, AI summary |
| 6 | Order status & AI summaries | System → Manager | Status, ETA, delay flag, timeline |
| 7 | Received & damaged quantities | Staff → System | Per PO line: good units, damaged units, note |
| 8 | Barcode scan & confirmation | Staff → System | Scanned SKU, chosen location |
| 9 | Work queue / storage recommendation | System → Staff | Deliveries to receive, recommended location + reason |
| 10 | Purchase order email | System → Supplier | PO number, lines (SKU, qty, price), total, delivery date, address |
| 11 | Discrepancy claim email | System → Supplier | Short/damaged/over lines, credit requested |
| 12 | Supplier messages | Supplier → System | Free-text confirmation, dispatch, delay, delivery |
| 13 | Prompts | System → LLM | Task instructions + JSON facts (no personal data) |
| 14 | LLM responses | LLM → System | JSON: quantities, reasons, emails, status/ETA, locations |

## System boundary
**Inside:** web user interface, API server, business rules and validation, database, scheduler, AI-agent orchestration and guardrails. **Outside:** people, suppliers, the POS, and the LLM provider. The LLM is treated as an external, untrusted advisor — every response is validated by the in-house system before it changes any data.

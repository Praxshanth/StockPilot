# Deliverable 11 — Design of the In-House System (processes not handled by the LLM)

Following Deliverable 10, the in-house system keeps only the responsibilities an LLM cannot or must not carry. This section scopes those responsibilities. Deliverables 12–16 design them.

## 11.1 In-house responsibilities

| # | Responsibility | Processes | Why not the LLM |
|---|---|---|---|
| IH-1 | **System of record**: products, suppliers, locations, inventory, carts, POs, events, transactions, users | All | Must be exact, persistent and transactional |
| IH-2 | **Approval workflow**: show the draft cart, accept edits, approve or reject | P3b | Human accountability for spend |
| IH-3 | **Purchase order creation**: split by supplier, totals, ETA | P4a | Deterministic arithmetic |
| IH-4 | **Order state machine**: apply the agent's interpretation only if it is valid | P5 | Integrity of status and dates |
| IH-5 | **Receiving capture**: received and damaged quantities, discrepancy arithmetic | P6a | Physical observation |
| IH-6 | **Storage confirmation**: barcode, zone and capacity validation | P8 | Physical observation and safety |
| IH-7 | **Inventory posting**: atomic stock update, receipt ledger, PO completion | P9 | Must be exact and auditable |
| IH-8 | **Agent orchestration & guardrails**: triggers (sale, schedule), tool functions, validation, fallback, logging | All agentic steps | Controls the agent |
| IH-9 | **Security**: authentication, sessions, role-based access | All | Security-critical |
| IH-10 | **User interface**: dashboard, cart, order tracking, receiving and storage, audit | All | Human interaction |

## 11.2 Architecture

```mermaid
flowchart LR
  subgraph Client["Web browser"]
    UI["User interface<br/>Dashboard · Inventory · Replenishment ·<br/>Order Tracking · Receiving & Storage · Activity"]
  end
  subgraph Server["In-house application server"]
    API["API layer<br/>routing · authentication · role guards"]
    BL["Business logic<br/>cart · PO · order state machine ·<br/>receiving · storage · posting"]
    ORC["Agent orchestrator<br/>triggers · tools · guardrails · fallback · log"]
    DAL["Data access layer"]
    SCH["Scheduler<br/>(periodic monitoring)"]
  end
  DB[("Relational database")]
  LLM["LLM service<br/>(Copilot / Claude / OpenAI)"]
  SUP["Supplier email<br/>(simulated)"]
  UI <--> API --> BL --> DAL --> DB
  BL <--> ORC
  SCH --> ORC
  ORC <--> LLM
  ORC --> DAL
  BL -. "PO email / claim" .-> SUP
```

| Layer | Prototype implementation |
|---|---|
| User interface | `public/` — single-page web app (HTML, CSS, JavaScript) |
| API layer | `app/server.js` — REST/JSON endpoints, bearer-token sessions, role guards |
| Business logic | `app/services.js` |
| Agent orchestrator | `app/agent.js` (tasks, tools, guardrails) and `app/llm.js` (LLM gateway) |
| Data access and database | `app/db.js` — SQLite, portable to PostgreSQL |
| Scheduler | `setInterval` in `app/server.js` (`AGENT_INTERVAL_MINUTES`) |

## 11.3 Major in-house use cases (designed in Deliverables 12–16)
- **Approve purchase request and place orders** (UC-2 + UC-3)
- **Process supplier message** (UC-4: in-house validation of the agent output)
- **Receive delivery** (UC-5)
- **Confirm storage and update inventory** (UC-6 + UC-7)
- **Autonomous monitoring orchestration** (UC-1: triggers and cart merge)

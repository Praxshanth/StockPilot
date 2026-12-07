# Deliverable 10 (Phase I) — Processes that can be relegated to an Agentic AI System

## 10.1 Approach
The brief asks us to *"make maximum use of the LLM capabilities so that your own workload as well as the need for designing an in-house system are minimized."* We therefore assigned **every process step that involves judgement, language, or routine decision-making to the AI agent**, and kept in the in-house system **only** what an LLM cannot do reliably or must not do:

| Keep in-house only if the step… | Why |
|---|---|
| is the **system of record** (stock levels, orders, transactions) | Must be exact, durable, transactional and auditable — an LLM has no persistent state |
| **commits money** (approval) | Accountability; the brief makes the store manager responsible |
| records a **physical fact** (counting goods, putting them on a shelf) | Only a person at the dock/shelf can observe it |
| is **security-critical** (login, roles) | Must be deterministic |
| **validates** AI output (guardrails) | The LLM is treated as an untrusted advisor |

Everything else is **agentic**: the agent perceives (reads the database, supplier messages), reasons (LLM), acts through tools (creates carts, writes and sends emails, updates order status, recommends locations), and runs **autonomously** on triggers (each sale, a schedule, each supplier message, each delivery).

## 10.2 Allocation of every process step

| # | Process step (BPMN, D3) | Handled by | What the agent does | What remains in-house |
|---|---|---|---|---|
| P1 | **Monitor stock** (after each sale and periodically) | **AI Agent** ✅ autonomous | Decides whether replenishment is needed from on-hand, demand, lead time and open orders | Scheduler/trigger; computes the raw metrics as a *tool* the agent calls |
| P2 | **Determine replenishment quantities** | **AI Agent** ✅ | Chooses products and quantities, writes a reason per line and a summary | Guardrails (clamp 50–200%, keep out-of-stock items) |
| P3a | **Raise purchase request** | **AI Agent** ✅ autonomous | Creates/updates the draft cart without being asked | Stores the cart |
| P3b | **Approve purchase request** | **Store Manager** (human) | — | Approval screen and audit trail |
| P4a | **Create POs per supplier** | In-house | — | Deterministic split by supplier, totals, ETA (simple, must be exact) |
| P4b | **Write & send PO to supplier** | **AI Agent** ✅ | Writes the purchase-order email | Validates it lists the PO number and every SKU; sends |
| P5a | **Read supplier messages** | **AI Agent** ✅ | Extracts status, new ETA (incl. relative dates), delay, summary from free text | Applies only forward status moves and valid dates |
| P5b | **Monitor delays & summarize** | **AI Agent** ✅ | Flags delays, rates risk, recommends action | Overdue-date check, dashboard alert |
| P6a | **Count delivered goods** | **Warehouse Staff** (human) | — | Receiving screen |
| P6b | **Compare received vs. ordered** | **AI Agent** ✅ + in-house arithmetic | Writes the discrepancy statement | Computes missing/over quantities |
| P6c | **Claim from supplier** | **AI Agent** ✅ | Drafts the claim email with credit amount | Stores the claim on the PO |
| P7 | **Assign storage location** | **AI Agent** ✅ | Chooses a location: zone, capacity, consolidation, balance | Rejects any location outside the candidate list |
| P8 | **Confirm storage (barcode scan)** | **Warehouse Staff** (human) | — | Checks SKU, zone, capacity |
| P9 | **Update inventory & dashboard** | In-house | — | Atomic stock posting, receipt transaction, PO completion |
| — | **Explain / report** (dashboard insights, audit) | **AI Agent** ✅ | Summaries in cart, order and activity views | Activity log |

**Result:** 10 of the 15 activities are performed by the AI agent; the in-house system is reduced to a **database, a thin UI for the three human decisions/observations (approve, count, scan), deterministic posting, and validation guardrails**.

## 10.3 Why each agentic step suits an LLM
| Capability needed | LLM strength | Steps |
|---|---|---|
| Weighing several signals (stock, demand, lead time, open orders) and explaining | Reasoning + natural-language explanation | P1, P2 |
| Writing business correspondence | Text generation in the right tone and format | P4b, P6c |
| Understanding unstructured messages ("delayed, new date in 2 days") | Information extraction, date resolution | P5a |
| Summarizing a timeline and judging risk | Summarization | P5b, reporting |
| Choosing among options with soft preferences | Constrained decision making | P7 |

## 10.4 Agent autonomy and control
| Level | Steps | Control |
|---|---|---|
| **Acts autonomously** (no human in the loop) | Monitoring, creating/updating draft cart, reading supplier messages and updating order status/ETA, writing PO emails, drafting claims, recommending storage | Output validated by in-house rules; every action logged with the engine used |
| **Human approves** | Purchase request → purchase orders | Manager approval gate (BPMN gateway) |
| **Human confirms physical fact** | Received quantities, storage location | Barcode scan; zone and capacity checks |

## 10.5 How the agent is built (architecture of the agent)
```mermaid
flowchart LR
  T["Triggers<br/>sale · schedule · supplier message ·<br/>delivery · manager request"] --> O["Agent orchestrator<br/>(in-house, thin)"]
  O -- "tool call" --> TL["Tools: stock metrics, location usage,<br/>order history (read DB)"]
  TL --> O
  O -- "prompt + JSON facts" --> L["LLM<br/>(Copilot / Claude / OpenAI)"]
  L -- "JSON decision" --> O
  O --> G["Guardrails<br/>(validate / clamp / fallback)"]
  G --> A["Actions: draft cart, send email,<br/>update order, recommend location"]
  G --> LOG["Agent log"]
```
The prompts are specified in Deliverable 10 (Phase II).

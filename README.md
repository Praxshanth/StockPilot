# StockPilot — Agentic AI-assisted Inventory Management System

Summer 2026 project. An AI agent runs the store's inventory process, **from raising the purchase request to physically storing received items**. The store manager approves spending; warehouse staff count and scan.

## Quick start
Requires **Node.js 22.13+**. There are no packages to install for the app.

```bash
npm start          # app at http://localhost:3000
npm test           # end-to-end test of the whole process
npm run reset      # restore demo data
npm run report     # docs → Final-Report.html + Final-Report.pdf + diagram PNGs (needs Chrome/Edge + internet)
npm run slides     # docs → StockPilot-Presentation.pptx (needs: pip install python-pptx)
```

| Login | Password | Role |
|---|---|---|
| `manager` | `manager123` | Store Manager |
| `staff` | `staff123` | Warehouse Staff |

**LLM (optional).** Create a `.env` file containing `ANTHROPIC_API_KEY=…` or `OPENAI_API_KEY=…`. Without a key, every agent task runs on the built-in rules engine. `AGENT_INTERVAL_MINUTES` sets the periodic monitoring interval (default 60; 0 turns it off).

## What the AI agent does
| Agent task | Trigger |
|---|---|
| Monitor stock and draft or update the replenishment cart | Every sale, every hour, or on demand |
| Write and send purchase-order emails | Manager approves the cart |
| Read supplier emails: status, ETA, delay | Supplier message arrives |
| Summarize an order and flag risk | On demand |
| Draft a discrepancy claim | Short, damaged or over-delivered goods |
| Recommend storage locations | Goods received |

## Deliverables (numbered as in the project brief)
| Phase I — Analysis | Phase II — Design | Phase III — Build & Deliver |
|---|---|---|
| [1 Context + Gen AI prompts](docs/01-context.md) | [10 Agentic AI prompts](docs/10b-agentic-ai-prompts.md) | [17 Implementation](docs/17-implementation.md) |
| [2 Problem statement](docs/02-problem-statement.md) | [11 In-house system](docs/11-in-house-system.md) | [18 Executive summary](docs/18-executive-summary.md) |
| [3 BPMN](docs/03-bpmn.md) ([.bpmn file](docs/bpmn/replenish-to-store.bpmn)) | [12 Sequence diagrams](docs/12-sequence-diagrams.md) | [19 Presentation](docs/19-presentation.md) ([.pptx](docs/StockPilot-Presentation.pptx)) |
| [4 Context diagram](docs/04-context-diagram.md) | [13 Interface design](docs/13-interface-design.md) | [20 Project management](docs/20-project-management.md) |
| [5 Use cases](docs/05-use-cases.md) | [14 Database design](docs/14-database-design.md) | **[Final report (PDF)](docs/Final-Report.pdf)** |
| [6 Data dictionary](docs/06-data-dictionary.md) | [15 Complete class diagram](docs/15-complete-class-diagram.md) | |
| [7 Class diagram](docs/07-class-diagram.md) | [16 Method contracts](docs/16-method-contracts.md) | |
| [9 User stories](docs/09-user-stories.md) | | |
| [10 Agentic AI processes](docs/10a-agentic-ai-processes.md) | | |

## Project structure
```
app/       server.js (API, auth, scheduler) · services.js (business logic) · agent.js (AI agent)
           llm.js (LLM gateway) · db.js (schema, seed, migrations)
public/    web UI
scripts/   smoke-test.js · build-report.js · build-bpmn.js · build-presentation.py
docs/      deliverables (Markdown), images/, bpmn/, Final-Report.pdf, StockPilot-Presentation.pptx
```

# Deliverable 19 — Presentation (10-minute voice-over PPT)

**File:** [StockPilot-Presentation.pptx](StockPilot-Presentation.pptx). There are 14 slides; each slide's speaker notes contain the script below.

**All team members participate.** The talk is split into four parts of about 2½ minutes each. If your team has 3 or 5 members, merge or split Parts B and C.

| Part | Presenter | Slides | Time |
|---|---|---|---|
| A — Context, problem, process | **Aryan Prasad Hegde** | 1–4 | 0:00–2:30 |
| B — Analysis: context, use cases, data, agentic split | **Prashanth Gopinath** | 5–7 | 2:30–5:00 |
| C — Design: prompts, in-house system | **Dinah Talatu Matankari** | 8–10 | 5:00–7:30 |
| D — Prototype demo, results, management, close | **Smitha Rajappa** | 11–14 | 7:30–10:00 |

## Script (≈ 130 words per minute)

| # | Slide | Presenter | Voice-over |
|---|---|---|---|
| 1 | Title | Aryan Prasad Hegde | "Hello, we are Aryan, Prashanth, Dinah and Smitha. Our project is StockPilot, an agentic AI-assisted inventory management system for a retail store. Over the next ten minutes we'll take you from the business problem, through our analysis and design, to a working prototype." |
| 2 | Context | Aryan Prasad Hegde | "Imagine you are the store manager of a large retail chain. You must keep thousands of items on the shelf without overstocking, and you own the whole process from raising a purchase request to putting the goods away. We identified nine key processes, from monitoring stock to updating inventory, and the data each one needs. We used Gen AI tools for our research, and the prompts are in Deliverable 1." |
| 3 | Problem | Aryan Prasad Hegde | "Today this is manual. Low stock is noticed late, quantities are guesswork, purchase orders are typed by hand, supplier emails sit in an inbox, short deliveries go unclaimed, and the stock spreadsheet is always behind. Our systems proposal sets out ten business requirements and the expected value: about half the stock-outs, less inventory, and an order prepared in minutes instead of an hour." |
| 4 | BPMN | Aryan Prasad Hegde | "This is our to-be process in BPMN. There are five lanes: the AI agent, the store manager, the in-house system, the supplier, and warehouse staff. A timer or a sale starts the agent. The only human gateway before money is spent is the manager's approval. After that, the agent writes the order, reads the supplier's replies, checks the delivery and recommends storage, and staff confirm with a barcode scan." |
| 5 | Context diagram & use cases | Prashanth Gopinath | "The context diagram shows the system and its external entities: the manager, warehouse staff, suppliers, the point-of-sale system, and the LLM service. We treat the LLM as an external advisor whose answers we always validate. From this we derived eleven use cases. Six are critical, including monitoring, approval, order tracking, receiving, and storage." |
| 6 | Data & class model | Prashanth Gopinath | "All data is documented in data-structure notation. For example, a purchase order is composed of a key, a supplier, dates, a status, and one or more PO lines. From the data dictionary we derived the class diagram: thirteen classes and their associations. We also wrote twenty-four user stories with acceptance criteria." |
| 7 | What the AI does | Prashanth Gopinath | "The brief asked us to make maximum use of the LLM. So we gave the agent every step that needs judgement or language. That means monitoring, choosing quantities, writing purchase-order emails, reading supplier messages, flagging delays, drafting claims, and choosing storage locations. That's ten of fifteen activities. The in-house system keeps only what an LLM must not do: the system of record, approving spend, physical counting and scanning, posting stock, security, and validating AI output." |
| 8 | Prompts | Dinah Talatu Matankari | "Each agent task has a precise prompt. It gives the model one narrow role, passes facts as JSON so the model never does the arithmetic, states hard rules, and demands a fixed JSON reply. For example, the supplier-message prompt turns 'delayed, new date in two days' into a status, an exact date and a delay flag. Every rule in a prompt is also enforced in code." |
| 9 | In-house design | Dinah Talatu Matankari | "For the in-house part we designed a layered architecture. On the slide is the sequence diagram for our major use case, approving the purchase request. One database transaction creates a purchase order per supplier. Then the agent writes each email, and the system validates that it lists every product before sending." |
| 10 | Database, class & contracts | Dinah Talatu Matankari | "The database has thirteen tables, with primary and foreign keys, and check constraints such as 'quantity can't be negative' and 'status must be valid'. The complete class diagram adds the methods. We wrote contracts in Structured English for the five most complex methods. For example, confirm-storage checks the barcode, temperature zone and capacity before it updates stock in a single transaction." |
| 11 | Demo: manager | Smitha Rajappa | "We built the prototype with an AI vibe-coding tool. Here is the dashboard. Two items are out of stock and one order is delayed. When stock drops, the agent drafts this cart by itself, with a reason for every line. The manager edits a quantity and approves, and the agent writes the purchase-order emails." |
| 12 | Demo: supplier & warehouse | Smitha Rajappa | "Here a supplier email says the shipment is delayed by two days. The agent reads it, sets the new date and flags the order red. At the dock, staff enter 95 cans instead of 100. The agent drafts a claim for the missing five and recommends storing them next to the existing stock. Staff scan, confirm, and inventory updates instantly." |
| 13 | Results & benefits | Smitha Rajappa | "An automated test runs the entire process, including failure cases such as wrong barcodes and unauthorized users, and it passes. We expect fewer stock-outs, lower inventory, orders in minutes, same-day delay alerts, and every shortage claimed. The project ran in three phases, and our timeline and meeting minutes are in the report." |
| 14 | Close | Smitha Rajappa | "In summary, the agent does the routine work and people keep control. We recommend a four-week pilot in one store. Thank you. We're happy to take questions." |

## Recording tips
- Record each part in PowerPoint (*Record → Record from current slide*) on its presenter's own computer, then merge the parts into one file and export it as MP4.
- Run `npm run reset` before any live demo recording so the data matches the screenshots.
- Keep the total under 10:00. Each part is about 330 words.

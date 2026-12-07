# Deliverable 1 — Description of the Context

## 1.1 The organization and the role studied
We study the **inventory management function of a single store of a large retail chain** (grocery / general merchandise format). The **store manager** is accountable for keeping every item available on the shelf without holding excessive stock. The store carries thousands of SKUs; our prototype models a representative slice of **17 SKUs in 5 categories** (Dairy, Grains, Pantry, Frozen, Household), supplied by **5 suppliers** with lead times of 2–6 days, and stored in **7 storage locations** across four temperature zones (Chilled, Frozen, Dry, Ambient).

| Stakeholder | Interest in inventory management |
|---|---|
| **Store Manager** | Owns stock availability and inventory cost; raises purchase requests; approves orders; follows up suppliers |
| **Warehouse / Receiving Staff** | Receive deliveries, check quantity and condition, store goods in the correct location, keep records accurate |
| **Suppliers** | Receive purchase orders; confirm, ship and deliver; resolve shortages and damage claims |
| **Customers** (indirect) | Expect items to be on the shelf |
| **Head office / Finance** (indirect) | Working capital tied up in stock; supplier payments and credit notes |

## 1.2 The inventory management function — key processes
Following the project brief ("from raising purchase request to physically storing the received items"), the function consists of nine key processes:

| # | Process | Description | Trigger |
|---|---|---|---|
| P1 | **Monitor stock** | Track on-hand quantity, sales (demand), stock already on order, and supplier lead time for every item | Continuous: each sale, and periodically |
| P2 | **Determine replenishment needs** | Decide *which* items to reorder and *how many*, balancing stock-out risk against excess inventory | Item at/below reorder point, or periodic review |
| P3 | **Raise & approve purchase request** | Prepare a purchase request (replenishment cart); the store manager reviews, modifies and approves it | Output of P2 |
| P4 | **Place purchase order** | Split the approved request into one purchase order per supplier and send it | Approval |
| P5 | **Track order** | Follow supplier confirmations, shipping updates and delays; act on delays | Supplier messages; due dates |
| P6 | **Receive items** | Count delivered goods, compare against the PO, record shortages/damage, claim from supplier | Delivery arrives |
| P7 | **Assign storage** | Decide where each received item should be stored (temperature zone, capacity, consolidation) | Goods received |
| P8 | **Confirm storage** | Physically put away the goods and confirm (barcode scan) | Storage assignment |
| P9 | **Update inventory** | Post the received quantities to the stock records and dashboard | Storage confirmed |

## 1.3 Data needed by these processes
| Data | Used by |
|---|---|
| Product master (SKU, name, category, unit, price, reorder threshold, storage type, preferred supplier) | P1–P9 |
| Supplier master (contact, lead time, rating) | P2, P4, P5 |
| Inventory by location (quantity on hand per product per location) | P1, P2, P7, P9 |
| Sales history (daily units sold per product) | P1, P2 |
| Storage locations (name, zone/type, capacity) | P7, P8 |
| Purchase requests (replenishment cart lines, quantities, reasons) | P3, P4 |
| Purchase orders & lines (ordered, received, damaged quantities; status; ETA) | P4–P9 |
| Supplier messages / order events | P5 |
| Inventory transactions (sales, receipts) | P1, P9 |

## 1.4 Current situation (as-is)
Inventory is managed manually with spreadsheets, email and paper delivery notes. The store manager checks stock by walking the aisles or reading a stock report, estimates order quantities from experience, emails suppliers, and tracks replies in the inbox. Receiving staff tick off a paper delivery note, store goods where space is available, and the stock spreadsheet is updated at the end of the day. Detailed problems are stated in Deliverable 2.

## 1.5 Why Agentic AI
Generative AI *produces content on request*; **Agentic AI pursues a goal autonomously**: it perceives its environment (data), reasons and plans, uses tools, takes actions, and adapts with limited human supervision ([Red Hat, *Agentic AI vs. generative AI*](https://www.redhat.com/en/topics/ai/agentic-ai-vs-generative-ai)). Inventory management is a strong fit because most of the work is **continuous monitoring, numeric judgement, and routine supplier communication** — exactly what an agent with access to the inventory database and email can do — while a few steps (spending approval, physical counting and put-away) must stay with people. The brief asks us to make **maximum use of the LLM** so the manager's workload and the in-house system are minimized; Deliverable 10 shows the resulting split.

## 1.6 Gen AI prompts used to obtain information
The project brief permits Gen AI tools for any step. Our team used **Claude (Anthropic), through the Claude Code tool**, for research, analysis, design and implementation ("vibe coding"). The prompts below are the ones used to produce this project.

**Prompts used (Claude Code):**
1. *"[Attached: one-page overview diagram of the end-to-end process, BPMN, system context, architecture, ER diagram, sequence diagram, UI layouts and the 19 deliverables] — I want to build this completely."*
2. *"Can you run the code?"*
3. *"It's very basic visually — I need it in a professional way."*
4. *"Can you explain what it is doing where AI agents play a role?"*
5. *"[Pasted: Project Report Deliverables and Summer 2026 Project Description] — these are our project requirements, so build according to this."*

**Research prompts for understanding the context** (the kind of prompts used with Gen AI to gather domain knowledge; team members should keep in the final report only the prompts they actually ran, e.g. in Microsoft Copilot, together with a short note of what was learned):

| # | Prompt | Purpose / what we took from it |
|---|---|---|
| R1 | "You are a retail operations consultant. List the end-to-end inventory management processes a store manager in a large retail chain is responsible for, from detecting low stock to putting received goods on the shelf. For each process give the trigger, the people involved, and the data used." | Identified processes P1–P9 and their data (§1.2–1.3) |
| R2 | "Explain reorder point, safety stock, lead time, review period and days of cover with a worked numeric example for a grocery item selling about 9 units per day with a 2-day supplier lead time." | Replenishment formula used by the agent (Deliverable 6, derived data) |
| R3 | "What are the most common problems in manual store inventory replenishment and goods receiving? Give causes and business impact." | Problem statement (Deliverable 2) |
| R4 | "Explain the difference between generative AI and agentic AI, with examples from supply chain and inventory management." | §1.5 and the AI/in-house split (Deliverable 10) |
| R5 | "Which inventory management tasks can an LLM-based agent perform reliably, which need tools or database access, and which must remain with humans or deterministic software? Justify each." | Deliverable 10 |
| R6 | "What information does a purchase order email to a supplier contain? What should a delivery discrepancy claim contain?" | Prompts for the PO-email and claim agents (Deliverable 10b) |
| R7 | "How should a warehouse decide where to store received goods? Consider temperature zones, capacity and consolidation." | Storage-assignment rules (Deliverable 10b, 16) |

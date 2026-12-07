# Deliverable 2 — Problem Statement (Systems Proposal)

> Presented in the standard **System Request** format (project sponsor, business need, business requirements, business value, special issues), preceded by a one-paragraph problem statement. If your instructor's in-class template differs, the content maps directly onto its headings.

## 2.1 Problem statement (summary)

| | |
|---|---|
| **The problem of** | manual, reactive inventory replenishment, supplier follow-up, receiving and put-away |
| **affects** | the store manager, warehouse staff, suppliers and, ultimately, customers |
| **the impact of which is** | stock-outs and lost sales, excess and expiring stock, late discovery of supplier delays, unrecorded short/damaged deliveries, goods stored in the wrong place, and inaccurate stock records |
| **a successful solution would** | continuously monitor stock, automatically prepare explained purchase requests, communicate with suppliers, flag delays, guide receiving and storage, and keep inventory records current — using an AI agent for as much of the work as possible while the manager keeps approval authority |

## 2.2 System Request

**Project name:** Agentic AI-assisted Inventory Management System ("StockPilot")

**Project sponsor:** Store Manager (accountable for store inventory), with support from Store Operations at head office.

**Business need**
The store must keep every item available without carrying excessive stock. Today the manager spends hours each week checking stock, calculating order quantities, writing purchase orders and chasing suppliers, and still experiences stock-outs and over-stocks. The organization wants to **automate the inventory management process from raising the purchase request to physically storing received items**, using Agentic AI to minimize both the manager's workload and the amount of custom software that must be built.

**Business problems (as-is)**
1. **Reactive replenishment** — low stock is noticed late, often only when the shelf is empty.
2. **Guesswork quantities** — order quantities ignore demand rate, lead time and stock already on order → stock-outs or excess.
3. **Manual purchase orders** — the manager types order emails supplier by supplier.
4. **Poor order visibility** — supplier replies sit in an inbox; delays are discovered when goods fail to arrive.
5. **Error-prone receiving** — shortages and damage are not consistently recorded or claimed from the supplier.
6. **Ad-hoc put-away** — staff store goods wherever there is space; products are split across locations or stored in the wrong temperature zone.
7. **Stale records** — the stock spreadsheet is updated in batches; decisions are made on outdated data.

**Business requirements**
The system must:
1. Monitor stock levels, sales and open orders for every item **continuously and periodically**, and detect items that need replenishment.
2. Automatically **prepare a purchase request (replenishment cart)** with recommended quantities and a reason for each line.
3. Allow the **store manager to review, modify, approve or reject** the request; nothing is ordered without approval.
4. Create **one purchase order per supplier** and **send it** to the supplier.
5. **Interpret supplier messages**, update order status and expected delivery, and **flag delays**.
6. Support **receiving**: record received and damaged quantities per line, identify discrepancies, and **prepare a claim** to the supplier.
7. **Recommend a storage location** for each received item, respecting temperature zone and capacity.
8. Let warehouse staff **confirm storage by barcode scan**.
9. **Update inventory** immediately on confirmation, and show current status on a **dashboard**.
10. Keep an **audit trail** of every AI decision and every stock movement; restrict functions by role.

**Business value**

| Tangible (estimated) | Intangible |
|---|---|
| ~50% fewer stock-out incidents → recovered sales | Higher customer satisfaction and trust |
| 10–20% lower average inventory (less over-ordering, less spoilage of perishables) | Manager time shifted from clerical work to supplier and staff management |
| Purchase-request preparation from 30–60 min to a < 5 min review | Consistent, explainable ordering decisions |
| Supplier credit recovered for 100% of recorded shortages/damage | Better supplier accountability and data for supplier evaluation |
| Less custom software to build and maintain (LLM handles reasoning and communication) | Scalable to more stores and SKUs |

**Special issues or constraints**
- **Human control:** spending (approval) and physical facts (counting, put-away) remain with people; AI output must be validated and logged.
- **LLM availability and cost:** the design assumes unlimited LLM access (per brief) but must still operate if the LLM is unavailable (rules-engine fallback).
- **Data quality:** reorder thresholds, lead times and storage zones must be correct for good recommendations.
- **Integration:** real supplier email/EDI and barcode hardware are simulated in the prototype.
- **Privacy/security:** only inventory data is sent to the LLM — no personal or payment data.
- **Timeline:** delivered within the Summer 2026 semester in three phases (Analysis → Design → Build).

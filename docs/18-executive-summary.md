# Deliverable 18 — Executive Summary

## StockPilot: an AI agent that runs store replenishment, with the manager in control

**The challenge.** A store manager in a large retail chain must keep thousands of items on the shelf without overstocking. Today this is done by hand. Low stock is noticed late, order quantities are guesswork, purchase orders are typed one by one, supplier emails pile up, delays surprise us, short deliveries go unclaimed, and stock records are out of date. The result is lost sales, wasted stock and a manager buried in routine work.

**Our solution.** We designed and built a system in which an **AI agent does the routine work of inventory management** and people make only the decisions that matter:

- **It watches stock all the time.** After every sale and every hour, the agent checks every item and prepares a purchase request, with a reason for each item.
- **The manager approves.** The manager reviews the request, changes anything they want, and approves it with one click. Nothing is bought without approval.
- **It talks to suppliers.** The agent writes and sends the purchase orders, reads the suppliers' replies, updates delivery dates and raises an alert when something is late.
- **It guides the warehouse.** When goods arrive, staff count them. The agent spots anything missing or damaged and drafts a claim to the supplier. It also tells staff where to store each item. Staff scan the barcode, and stock records update instantly.

**Why it is safe.** The AI drafts and recommends; people approve spending and confirm what is physically on the shelf. The system checks every AI answer:
- Order quantities must stay within limits.
- Emails must list the right products.
- Storage must be in the right temperature zone.

Every AI action is recorded. If the AI service is unavailable, a built-in backup engine takes over, so the store never stops.

**What we delivered.**
- A complete analysis and design: process models, data model, use cases, user stories, AI prompts, database and software design.
- A **working prototype** covering the whole process, from detecting low stock to putting goods on the shelf, with two user roles and an automated test of every step.

**Expected benefits.**
- **About half as many empty shelves**, because items are reordered on time, in the right amounts.
- **Less money tied up in stock**, because quantities follow actual demand and account for what is already on order.
- **Preparing an order takes a 5-minute review instead of up to an hour.** The agent prepares the order and writes the emails.
- **Supplier delays are flagged the day they happen.** Today they are discovered when the delivery does not arrive.
- **Every short or damaged delivery is claimed** from the supplier.
- **Stock records are always current**, and goods are always stored in the right place.

**Cost.** The software needs no licences. AI usage costs a few cents per task, and most of the system's "thinking" is done by the AI rather than by custom software. That keeps development and maintenance small.

**Recommendation.** Run a **4-week pilot in one store** and compare stock-outs, inventory level and the manager's time against today. Then connect real supplier email and barcode scanners and roll the system out to more stores.

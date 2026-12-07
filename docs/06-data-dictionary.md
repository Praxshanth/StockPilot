# Deliverable 6 — Data Documentation (Data Structure Notation)

All data used in the BPMN (D3), context diagram (D4) and use cases (D5) is documented below using **data structure notation**:

| Symbol | Meaning |
|---|---|
| `=` | is composed of |
| `+` | and |
| `[ A | B ]` | either A or B (selection) |
| `{ X }` | repetition of X (zero or more); `1{ X }n` = one or more |
| `( X )` | X is optional |
| `@X` | X is the key (identifier) |
| `* ... *` | comment |

---

## 6.1 Data stores (entities)

```text
SUPPLIER            = @Supplier ID + Supplier Name + Contact Info + Lead Time Days + (Supplier Rating)

PRODUCT             = @Product ID + SKU + Product Name + Category + Unit Of Measure + Unit Price
                      + Reorder Threshold + Storage Type + Supplier ID

Category            = [ "Dairy" | "Grains" | "Pantry" | "Frozen" | "Household" ]
Storage Type        = [ "Chilled" | "Frozen" | "Dry" | "Ambient" ]

STORAGE LOCATION    = @Location ID + Location Name + Capacity Units + Location Type
Location Type       = Storage Type

INVENTORY RECORD    = @Inventory ID + Product ID + Location ID + Quantity On Hand + Last Updated
                      * one record per product per location *

REPLENISHMENT CART  = @Cart ID + Cart Status + (AI Summary) + AI Mode + Trigger Source + Created At
                      + (Reviewed By User ID + Reviewed At) + {Cart Line}
Cart Line           = Cart Line ID + Product ID + Recommended Quantity + Order Quantity + Unit Price + (Reason)
Cart Status         = [ "Draft" | "Approved" | "Rejected" | "Superseded" ]
Trigger Source      = [ "manual" | "low_stock" | "scheduled" ]
AI Mode             = [ "llm:<provider>/<model>" | "rules" | "rules (fallback)" | "manual" ]

PURCHASE ORDER      = @PO ID + Supplier ID + (Cart ID) + Order Date + Expected Delivery Date + PO Status
                      + Total Amount + Delay Flag + (AI Summary) + (PO Email) + (Claim Email)
                      + Created By User ID + 1{PO Line}n + {Order Event}
PO Status           = [ "Sent" | "Confirmed" | "In Transit" | "Delivered" | "Received" | "Completed" | "Cancelled" ]
PO Email            = Email Subject + Email Body
Claim Email         = Email Subject + Email Body

PO Line             = @PO Line ID + PO ID + Product ID + Quantity Ordered + Unit Price
                      + (Quantity Received) + Quantity Damaged + (Receiving Note)
                      + (Recommended Location ID + Recommendation Reason)
                      + (Stored Location ID) + Storage Confirmed Flag + (Confirmed By User ID + Confirmed At)

ORDER EVENT         = @Event ID + PO ID + PO Status + Event Message + Event Source + Event Timestamp
Event Source        = [ "system" | "supplier" | "agent" | "user" ]

INVENTORY TRANSACTION = @Transaction ID + Product ID + (Location ID) + Transaction Type + Signed Quantity
                        + (Reference) + (User ID) + Transaction Timestamp
Transaction Type    = [ "sale" | "receipt" | "adjustment" ]

AGENT LOG ENTRY     = @Log ID + Agent Task + AI Mode + Output Summary + Log Timestamp
Agent Task          = [ "monitor_stock" | "generate_cart" | "draft_po_email" | "interpret_supplier_message"
                      | "summarize_order" | "draft_claim" | "recommend_storage" ]

USER                = @User ID + Username + Full Name + Role + Password Hash + Password Salt
Role                = [ "manager" | "staff" ]
SESSION             = @Session Token + User ID + Created At
```

## 6.2 Data flows

```text
Sales Transaction        = Product ID + Quantity Sold + Sale Timestamp
Login Credentials        = Username + Password
Stock Metrics            = 1{Product Stock Metric}n
Product Stock Metric     = Product ID + On Hand + On Order + Average Daily Demand + (Days Of Cover)
                           + Lead Time Days + Reorder Point + Target Level + Recommended Quantity
                           + Stock Status + Urgency
Stock Status             = [ "ok" | "low" | "out_of_stock" ]
Urgency                  = [ "high" | "medium" | "none" ]

Draft Replenishment Cart = Cart ID + AI Summary + AI Mode + Trigger Source + 1{Cart Line}n + Cart Total
Cart Edit                = Cart Line ID + Order Quantity
Approval Decision        = Cart ID + [ "approve" | "reject" ]

Purchase Order Email     = PO Number + Supplier Name + 1{SKU + Product Name + Quantity Ordered + Unit Price}n
                           + Total Amount + Requested Delivery Date + Delivery Address + Manager Name
Supplier Message         = PO ID + Message Text
Message Interpretation   = (Reported Status) + (Expected Delivery Date) + Delay Indicator + Interpretation Summary
Order Status Report      = PO Number + PO Status + Expected Delivery Date + Delay Flag + (AI Summary) + {Order Event}

Receiving Entry          = PO ID + 1{PO Line ID + Quantity Received + Quantity Damaged + (Receiving Note)}n
Discrepancy Statement    = { Product Name + [ Quantity Damaged | Quantity Missing | Quantity Over ] }
Discrepancy Claim Email  = PO Number + 1{SKU + Quantity Ordered + Quantity Received + Quantity Damaged
                           + (Quantity Missing) + (Quantity Over)}n + Credit Amount
Storage Recommendation   = 1{PO Line ID + Recommended Location ID + Recommendation Reason}n
Storage Confirmation     = PO ID + PO Line ID + Scanned SKU + Location ID

LLM Prompt               = System Instructions + Task Facts (JSON)
LLM Response             = JSON Object * shape defined per task in Deliverable 10b *

Dashboard                = Total Products + Low Stock Count + Out Of Stock Count + Open Orders Count
                           + Delayed Orders Count + Inventory Value + {Product Stock Metric}
                           + {Delayed Order} + {Agent Log Entry}
```

## 6.3 Data elements

| Data element | Type | Length / format | Allowed values / range | Description |
|---|---|---|---|---|
| Supplier ID, Product ID, Location ID, Inventory ID, Cart ID, Cart Line ID, PO ID, PO Line ID, Event ID, Transaction ID, Log ID, User ID | Integer | — | ≥ 1, system-generated | Surrogate keys |
| PO Number | Text | `PO-` + 4 digits | e.g. PO-0007 | Display form of PO ID |
| SKU | Text | 3 letters + `-` + 3 digits | unique, e.g. MLK-001 | Product code; barcode value |
| Supplier Name | Text | ≤ 100 | unique | |
| Contact Info | Text | ≤ 200 | | Email and phone |
| Lead Time Days | Integer | — | 0–60 | Order-to-delivery days |
| Supplier Rating | Decimal | 1 dp | 0.0–5.0 | |
| Product Name | Text | ≤ 100 | | |
| Unit Of Measure | Text | ≤ 20 | bottle, bag, tub, block, pack, can | |
| Unit Price, Total Amount, Credit Amount | Decimal | 2 dp | ≥ 0.00 | US dollars |
| Reorder Threshold | Integer | — | ≥ 0 | Minimum stock set by manager |
| Location Name | Text | ≤ 50 | unique | e.g. "Cold Room A" |
| Capacity Units | Integer | — | > 0 | Max units at a location |
| Quantity On Hand | Integer | — | ≥ 0 | |
| Order Quantity, Quantity Ordered | Integer | — | 1–100,000 | |
| Recommended Quantity | Integer | — | ≥ 0, multiple of 5 | Agent baseline |
| Quantity Received, Quantity Damaged | Integer | — | 0 – 2 × Quantity Ordered | Entered at receiving |
| Quantity Missing | Integer (derived) | — | Ordered − Received − Damaged (if > 0) | |
| Quantity Over | Integer (derived) | — | −(Ordered − Received − Damaged) (if > 0) | |
| Signed Quantity | Integer | — | negative = sale, positive = receipt | |
| Order Date, Expected Delivery Date | Date | YYYY-MM-DD | Expected ≥ Order Date | |
| Created At, Last Updated, Timestamps | Date-time | ISO-8601 | | |
| Delay Flag, Storage Confirmed Flag | Boolean | 0/1 | | |
| Reason, AI Summary, Interpretation Summary, Recommendation Reason | Text | ≤ 300 | | Agent-generated, validated |
| Email Subject | Text | ≤ 200 | | |
| Email Body | Text | ≤ 5000 | | |
| Message Text | Text | 1–4000 | | Supplier free text |
| Receiving Note | Text | ≤ 300 | | |
| Scanned SKU | Text | as SKU | must equal line SKU | |
| Username | Text | ≤ 30 | unique, lower case | |
| Password Hash | Text | 64 hex | scrypt, 32 bytes | |
| Password Salt | Text | 32 hex | random 16 bytes | |
| Session Token | Text | 48 hex | random | |

## 6.4 Derived data (computed, never stored)

```text
On Hand              = Σ Quantity On Hand of all INVENTORY RECORDs for the product
On Order             = Σ Quantity Ordered on POs with PO Status in ["Sent"|"Confirmed"|"In Transit"|"Delivered"]
                       + Σ Quantity Received on "Received" PO lines not yet stored
Average Daily Demand = Σ |Signed Quantity| of "sale" transactions in last 30 days ÷ 30
Days Of Cover        = On Hand ÷ Average Daily Demand
Reorder Point        = max( Reorder Threshold , ⌈Average Daily Demand × (Lead Time Days + 3)⌉ )
Target Level         = max( 2 × Reorder Threshold , ⌈Average Daily Demand × (Lead Time Days + 7 + 3)⌉ )
Recommended Quantity = if On Hand + On Order ≤ Reorder Point
                       then round-up-to-5( Target Level − On Hand − On Order ) else 0
Stock Status         = "out_of_stock" if On Hand = 0; "low" if On Hand ≤ Reorder Threshold; else "ok"
Is Delayed           = PO Status in ["Sent"|"Confirmed"|"In Transit"] and (Delay Flag or Expected Delivery Date < today)
Free Capacity        = Capacity Units − Σ Quantity On Hand at the location
```

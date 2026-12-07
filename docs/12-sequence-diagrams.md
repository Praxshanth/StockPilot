# Deliverable 12 — Object Behavior Model: Sequence Diagrams

The major in-house use case is **UC-2 + UC-3: Approve purchase request and place purchase orders**. It is the point where the AI's proposal becomes a financial commitment. Two further in-house flows are included because they carry the most validation logic. Object names match the complete class diagram (Deliverable 15).

## 12.1 Major use case — Approve purchase request and place purchase orders (UC-2, UC-3)

```mermaid
sequenceDiagram
  autonumber
  actor SM as Store Manager
  participant UI as :ReplenishmentUI
  participant API as :ApiServer
  participant SVC as :InventoryService
  participant AG as :AIAgent
  participant LLM as :LLMGateway
  participant DB as :Database
  participant SUP as Supplier

  SM->>UI: open Replenishment
  UI->>API: GET /api/carts/current
  API->>API: authenticate(token), check role = manager
  API->>SVC: getCurrentCart()
  SVC->>DB: select draft cart + lines
  DB-->>SVC: cart
  SVC-->>UI: cart (lines, reasons, AI summary, total)
  UI-->>SM: display draft cart

  loop for each edited line
    SM->>UI: change quantity
    UI->>API: PUT /api/carts/{id}/items/{line}
    API->>SVC: updateCartItem(cartId, lineId, qty)
    SVC->>SVC: validate cart is Draft, qty integer 1..100000
    SVC->>DB: update cart_item
  end

  SM->>UI: Approve & place orders
  UI-->>SM: confirmation dialog (n POs, total)
  SM->>UI: confirm
  UI->>API: POST /api/carts/{id}/approve
  API->>SVC: approveCart(cartId, user)
  SVC->>SVC: validate Draft and not empty
  SVC->>SVC: group lines by supplier
  rect rgb(235, 242, 255)
  note over SVC,DB: single database transaction
  loop for each supplier
    SVC->>DB: insert purchase_order (Sent, ETA = today + lead time, total)
    SVC->>DB: insert purchase_order_items
    SVC->>DB: insert order_event "approved by manager"
  end
  SVC->>DB: update cart status = Approved
  end
  loop for each new PO
    SVC->>AG: draftSupplierEmail(po)
    AG->>LLM: completeJSON(PO-email prompt, PO facts)
    LLM-->>AG: {subject, body}
    AG->>AG: validate body contains PO number and every SKU (else template)
    AG->>DB: insert agent_log
    AG-->>SVC: email
    SVC->>DB: save email on PO, insert event "sent to supplier"
    SVC-)SUP: send purchase order email (simulated)
  end
  SVC-->>API: cart + orders
  API-->>UI: 200 OK
  UI-->>SM: "Approved, sent PO-0004, PO-0005, PO-0006" and open Order Tracking
```

## 12.2 Process supplier message (UC-4): in-house validation of the agent's interpretation

```mermaid
sequenceDiagram
  autonumber
  participant SUP as Supplier
  actor SM as Store Manager
  participant UI as :OrderTrackingUI
  participant API as :ApiServer
  participant SVC as :InventoryService
  participant AG as :AIAgent
  participant LLM as :LLMGateway
  participant DB as :Database

  SUP-)SM: email "PO-0002 delayed, new date in 2 days"
  SM->>UI: paste message, click Let AI interpret
  UI->>API: POST /api/orders/{id}/supplier-message
  API->>SVC: processSupplierMessage(poId, text)
  SVC->>SVC: validate text 1..4000 chars, order open
  SVC->>AG: interpretSupplierMessage(po, text)
  alt LLM available
    AG->>LLM: completeJSON(interpret prompt, order + message)
    LLM-->>AG: {status, expected_delivery, delayed, summary}
  else LLM unavailable
    AG->>AG: keyword and date rules
  end
  AG->>DB: insert agent_log
  AG-->>SVC: interpretation
  SVC->>SVC: status only forward, ETA valid and ≥ order date, delayed if ETA later
  SVC->>DB: update PO status, ETA, delay_flag, ai_summary (transaction)
  SVC->>DB: insert events (supplier message, AI interpretation)
  SVC-->>UI: interpretation + order
  UI-->>SM: timeline updated, Delayed badge, dashboard alert
```

## 12.3 Receive delivery, confirm storage and update inventory (UC-5 → UC-8)

```mermaid
sequenceDiagram
  autonumber
  actor WS as Warehouse Staff
  participant UI as :ReceivingUI
  participant API as :ApiServer
  participant SVC as :InventoryService
  participant AG as :AIAgent
  participant DB as :Database

  WS->>UI: open delivery PO-0003
  WS->>UI: enter received / damaged per line
  UI->>API: POST /api/orders/{id}/receive
  API->>SVC: receiveOrder(poId, lines, user)
  SVC->>SVC: validate status Delivered, integers 0..2×ordered
  SVC->>AG: describeDiscrepancies(lines)
  SVC->>DB: save quantities, status Received, event (transaction)
  opt discrepancy exists
    SVC->>AG: draftDiscrepancyClaim(po, lines)
    AG-->>SVC: claim email
    SVC->>DB: save claim on PO, event
  end
  SVC->>AG: recommendStorage(lines)
  AG->>DB: read location usage and holdings
  AG-->>SVC: location + reason per line
  SVC->>DB: save recommendations
  SVC-->>UI: discrepancy statement, recommendations

  loop each line
    WS->>UI: scan barcode, confirm location
    UI->>API: POST /api/orders/{id}/items/{line}/confirm-storage
    API->>SVC: confirmStorage(poId, lineId, locationId, sku, user)
    SVC->>SVC: SKU matches? zone matches? capacity sufficient?
    rect rgb(235, 242, 255)
    note over SVC,DB: single transaction
    SVC->>DB: inventory += received qty at location
    SVC->>DB: insert inventory_transaction (receipt)
    SVC->>DB: mark line stored, insert event
    end
    SVC->>SVC: completeIfStored(poId)
    SVC-->>UI: updated order
  end
  UI-->>WS: "PO-0003 completed, inventory updated"
```

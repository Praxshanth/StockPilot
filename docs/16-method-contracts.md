# Deliverable 16 — Software Design: Method Contracts and Algorithms (Structured English)

We document the **five most complex methods** of the in-house system. Each one coordinates the AI agent, validates its output, and changes several tables atomically. Each contract uses the standard format, followed by its algorithm in Structured English. The prototype implements them in [app/services.js](../app/services.js).

---

## Contract 1 — autoMonitor

| Field | Description |
|---|---|
| **Method name** | autoMonitor |
| **Class name** | InventoryService |
| **ID** | M-01 |
| **Clients (consumers)** | Scheduler (periodic), `recordSale` (low-stock event) |
| **Associated use cases** | UC-1 Monitor stock and generate replenishment cart |
| **Description of responsibilities** | Autonomously detect products that need replenishment and make sure each one is in a draft purchase request. Create a new AI-drafted cart if none exists; otherwise add only the newly needed products, without overwriting the manager's edits. |
| **Arguments received** | trigger : TriggerSource ("low_stock" or "scheduled") |
| **Type of value returned** | MonitorResult {action, cartId, products[]} or null |
| **Pre-conditions** | Products, suppliers and inventory records exist; trigger is "low_stock" or "scheduled" |
| **Post-conditions** | Every product with recommendedQuantity > 0 is a line of exactly one Draft cart. The cart's triggerSource records why it was created. An agent-log entry exists. |

**Algorithm (Structured English)**
```text
BEGIN autoMonitor(trigger)
  metrics = AIAgent.computeStockMetrics()
  draft = the most recent cart WHERE status = "Draft" (may be none)
  IF draft exists THEN
     draftProducts = product IDs of draft's lines
  ELSE
     draftProducts = empty set
  ENDIF
  missing = metrics WHERE recommendedQuantity > 0 AND productId NOT IN draftProducts
  IF missing is empty THEN
     IF trigger = "scheduled" THEN write agent log "Scheduled check: no new replenishment needed" ENDIF
     RETURN null
  ENDIF
  IF draft does not exist THEN
     cart = generateCart(trigger)          -- AI agent drafts quantities, reasons and summary
     RETURN {action "created_cart", cart.cartId, product names of cart lines}
  ELSE
     BEGIN TRANSACTION
        FOR EACH product IN missing
           INSERT cart line (draft, product, quantity = recommendedQuantity,
                             reason = "Auto-added by monitoring agent: " + rule reason)
        ENDFOR
     COMMIT
     write agent log "added <products> to draft cart"
     RETURN {action "added_to_cart", draft.cartId, product names of missing}
  ENDIF
END
```

---

## Contract 2 — approveCart

| Field | Description |
|---|---|
| **Method name** | approveCart |
| **Class name** | InventoryService |
| **ID** | M-02 |
| **Clients (consumers)** | ApiServer (`POST /api/carts/{id}/approve`) ← ReplenishmentUI |
| **Associated use cases** | UC-2 Review and approve purchase request; UC-3 Place purchase order |
| **Description of responsibilities** | Turn an approved purchase request into one purchase order per supplier. Have the AI agent write each PO email, validate it, and send it. |
| **Arguments received** | cartId : int; user : User |
| **Type of value returned** | {cart : ReplenishmentCart, orders : PurchaseOrder[]} |
| **Pre-conditions** | user.role = "manager"; the cart exists; cart.status = "Draft"; the cart has ≥ 1 line |
| **Post-conditions** | For each distinct supplier in the cart there is one PurchaseOrder with status "Sent", expectedDelivery = today + supplier.leadTimeDays, POLines copied from the cart, and totalAmount = Σ qty × price. Each PO has a stored email that contains its PO number and every SKU. cart.status = "Approved" with reviewer and time. Either all POs are created or none (atomic). |

**Algorithm (Structured English)**
```text
BEGIN approveCart(cartId, user)
  IF user.role ≠ "manager" THEN RAISE Forbidden ENDIF
  READ cart WITH lines
  IF cart not found THEN RAISE NotFound ENDIF
  IF cart.status ≠ "Draft" THEN RAISE Conflict "cart can no longer be edited" ENDIF
  IF cart has no lines THEN RAISE BadRequest "cannot approve an empty cart" ENDIF
  groups = cart lines GROUPED BY supplier
  BEGIN TRANSACTION
     FOR EACH (supplier, lines) IN groups
        total = Σ line.quantity × line.unitPrice
        INSERT purchase order (supplier, cart, orderDate = today,
               expectedDelivery = today + supplier.leadTimeDays, status = "Sent", total, createdBy = user)
        FOR EACH line IN lines
           INSERT PO line (product, quantityOrdered = line.quantity, unitPrice = line.unitPrice)
        ENDFOR
        INSERT order event ("Sent", "approved by <user>", source "system")
     ENDFOR
     UPDATE cart SET status = "Approved", reviewedBy = user, reviewedAt = now
  COMMIT        -- on any failure ROLLBACK: no partial orders
  FOR EACH new purchase order po
     email = AIAgent.draftSupplierEmail(po)
        -- agent: LLM writes {subject, body}; IF body lacks po number or any SKU, or the LLM fails,
        --        THEN use the standard template
     UPDATE po SET poEmailSubject, poEmailBody = email
     INSERT order event ("Sent", "AI agent wrote and sent the PO email", source "agent")
     SEND email to supplier (simulated)
  ENDFOR
  RETURN cart, purchase orders
END
```

---

## Contract 3 — processSupplierMessage

| Field | Description |
|---|---|
| **Method name** | processSupplierMessage |
| **Class name** | InventoryService |
| **ID** | M-03 |
| **Clients (consumers)** | ApiServer (`POST /api/orders/{id}/supplier-message`) ← OrderTrackingUI; `simulateSupplierUpdate` |
| **Associated use cases** | UC-4 Track order / process supplier message |
| **Description of responsibilities** | Have the AI agent interpret a free-text supplier message. Validate the interpretation and apply it to the order (status, ETA, delay flag, summary). Record the message and interpretation in the order timeline. |
| **Arguments received** | poId : int; message : string |
| **Type of value returned** | {interpretation : Interpretation, order : PurchaseOrder} |
| **Pre-conditions** | 1 ≤ length(message) ≤ 4000; the PO exists; PO.status ∈ {Sent, Confirmed, In Transit} |
| **Post-conditions** | PO.status = interpreted status only if it is later in the flow, otherwise unchanged. PO.expectedDelivery = interpreted date only if it is a valid date ≥ orderDate. PO.delayFlag = 1 if a delay was reported, the ETA moved later, or the order was already delayed (and the order is not Delivered). Two order events (supplier message, AI interpretation) and an agent-log entry exist. |

**Algorithm (Structured English)**
```text
BEGIN processSupplierMessage(poId, message)
  text = TRIM(message)
  IF text is empty THEN RAISE BadRequest "paste the supplier message first" ENDIF
  IF LENGTH(text) > 4000 THEN RAISE BadRequest "message is too long" ENDIF
  READ po; IF not found THEN RAISE NotFound ENDIF
  IF po.status NOT IN ("Sent", "Confirmed", "In Transit") THEN RAISE Conflict ENDIF

  r = AIAgent.interpretSupplierMessage(po, text)
      -- agent: LLM returns {status, expected_delivery, delayed, summary};
      -- IF LLM unavailable THEN keyword rules (confirm / dispatch / delivered / delay words)
      --    and date rules (YYYY-MM-DD, "Oct 30", "in N days", "tomorrow")

  flow = ["Sent", "Confirmed", "In Transit", "Delivered"]
  IF r.status is given AND position of r.status in flow > position of po.status in flow THEN
     newStatus = r.status
  ELSE
     newStatus = po.status
  ENDIF
  IF r.expected_delivery is a valid date AND r.expected_delivery ≥ po.orderDate THEN
     newEta = r.expected_delivery
  ELSE
     newEta = po.expectedDelivery
  ENDIF
  IF newStatus ≠ "Delivered" AND (r.delayed OR newEta > po.expectedDelivery OR po.delayFlag = 1) THEN
     delayed = true
  ELSE
     delayed = false
  ENDIF

  BEGIN TRANSACTION
     UPDATE po SET status = newStatus, expectedDelivery = newEta, delayFlag = delayed, aiSummary = r.summary
     INSERT order event (newStatus, "Supplier message: <text>", source "supplier")
     INSERT order event (newStatus, "AI agent read the message: <r.summary> [status/ETA changes]", source "agent")
  COMMIT
  RETURN r with applied status, ETA and delayed; updated po
END
```

---

## Contract 4 — receiveOrder

| Field | Description |
|---|---|
| **Method name** | receiveOrder |
| **Class name** | InventoryService |
| **ID** | M-04 |
| **Clients (consumers)** | ApiServer (`POST /api/orders/{id}/receive`) ← ReceivingUI |
| **Associated use cases** | UC-5 Receive delivery; UC-8 Draft discrepancy claim (extend); starts UC-6 |
| **Description of responsibilities** | Record what was physically received for each PO line and state any discrepancies. Have the agent draft a supplier claim when needed, then obtain AI storage recommendations. |
| **Arguments received** | poId : int; lines : list of {lineId, quantityReceived, quantityDamaged, note}; user : User |
| **Type of value returned** | {discrepancy : string, order : PurchaseOrder} |
| **Pre-conditions** | PO exists; PO.status = "Delivered"; an input line is supplied for every PO line |
| **Post-conditions** | Every PO line has quantityReceived and quantityDamaged (integers, 0 ≤ value ≤ 2 × ordered) and a note. PO.status = "Received". A discrepancy event exists. If any line is short, damaged or over-delivered, PO.claimSubject and claimBody are stored. Every line with quantityReceived > 0 has a recommended location and reason. Lines with 0 received are marked stored. |

**Algorithm (Structured English)**
```text
BEGIN receiveOrder(poId, lines, user)
  READ po WITH lines; IF not found THEN RAISE NotFound ENDIF
  IF po.status ≠ "Delivered" THEN RAISE Conflict "only delivered orders can be received" ENDIF
  FOR EACH poLine IN po.lines
     input = the line in lines WITH lineId = poLine.lineId
     IF input not found THEN RAISE BadRequest "missing received quantity for <product>" ENDIF
     IF input.quantityReceived is not an integer in [0, 2 × poLine.quantityOrdered] THEN RAISE BadRequest ENDIF
     IF input.quantityDamaged is not an integer in [0, 2 × poLine.quantityOrdered] THEN RAISE BadRequest ENDIF
     missing = poLine.quantityOrdered − input.quantityReceived − input.quantityDamaged
  ENDFOR
  discrepancy = AIAgent.describeDiscrepancies(checked lines)
     -- "All items received in full" OR "Discrepancies found — <product>: n damaged, m missing / over-delivered"
  BEGIN TRANSACTION
     FOR EACH checked line UPDATE PO line SET quantityReceived, quantityDamaged, receivingNote
     UPDATE po SET status = "Received"
     INSERT order event ("Received", "Goods-in check by <user>. <discrepancy>", source "user")
  COMMIT
  claim = AIAgent.draftDiscrepancyClaim(po, checked lines)
     -- null when there is no discrepancy; credit = Σ (missing + damaged) × unit price
  IF claim is not null THEN
     UPDATE po SET claimSubject, claimBody = claim
     INSERT order event ("Received", "AI agent drafted a discrepancy claim", source "agent")
  ENDIF
  CALL recommendStorageForOrder(poId)
     -- AIAgent.recommendStorage for lines with quantityReceived > 0;
     -- lines with 0 received are marked stored
  RETURN discrepancy, updated po
END
```

---

## Contract 5 — confirmStorage

| Field | Description |
|---|---|
| **Method name** | confirmStorage |
| **Class name** | InventoryService |
| **ID** | M-05 |
| **Clients (consumers)** | ApiServer (`POST /api/orders/{id}/items/{line}/confirm-storage`) ← ReceivingUI |
| **Associated use cases** | UC-6 Assign and confirm storage; UC-7 Update inventory |
| **Description of responsibilities** | Validate the physical put-away (barcode, temperature zone, capacity) and post the received stock to inventory atomically. Complete the PO when all lines are stored. |
| **Arguments received** | poId : int; lineId : int; locationId : int; scannedSku : string; user : User |
| **Type of value returned** | PurchaseOrder (updated) |
| **Pre-conditions** | PO.status = "Received"; the line belongs to the PO and is not yet stored; UPPER(TRIM(scannedSku)) = line.product.sku; location exists; location.locationType = product.storageType; line.quantityReceived ≤ location.freeCapacity() |
| **Post-conditions** | inventory(product, location).quantityOnHand increased by line.quantityReceived (record created if absent). One InventoryTransaction of type "receipt" with reference = PO number exists. line.storageConfirmed = true, with location, user and time. An order event exists. If no unstored lines remain, PO.status = "Completed" with a completion event. |

**Algorithm (Structured English)**
```text
BEGIN confirmStorage(poId, lineId, locationId, scannedSku, user)
  READ po WITH lines
  IF po.status ≠ "Received" THEN RAISE Conflict "order is not awaiting storage" ENDIF
  line = po.lines WHERE lineId = lineId
  IF line not found THEN RAISE NotFound ENDIF
  IF line.storageConfirmed THEN RAISE Conflict "already confirmed" ENDIF
  IF UPPER(TRIM(scannedSku)) ≠ line.sku THEN RAISE BadRequest "barcode does not match <product>" ENDIF
  location = location usage WHERE locationId = locationId
  IF location not found THEN RAISE BadRequest "choose a valid storage location" ENDIF
  IF location.locationType ≠ line.storageType THEN
     RAISE BadRequest "<product> requires <type> storage"
  ENDIF
  IF line.quantityReceived > location.freeCapacity THEN
     RAISE Conflict "<location> only has <free> units free"
  ENDIF
  BEGIN TRANSACTION
     IF an inventory record exists FOR (line.product, location) THEN
        ADD line.quantityReceived TO its quantityOnHand; SET lastUpdated = now
     ELSE
        INSERT inventory record (line.product, location, line.quantityReceived, now)
     ENDIF
     INSERT inventory transaction ("receipt", +line.quantityReceived, location, reference = po number, user)
     UPDATE line SET storageLocation = location, storageConfirmed = true, confirmedBy = user, confirmedAt = now
     INSERT order event ("Received", "<qty> × <product> stored in <location> (barcode scanned by <user>)", "user")
  COMMIT
  CALL completeIfStored(poId):
     IF no line of po has storageConfirmed = false AND po.status = "Received" THEN
        UPDATE po SET status = "Completed"
        INSERT order event ("Completed", "All items stored. Inventory updated.", "system")
     ENDIF
  RETURN updated po
END
```

# Deliverable 15 — Complete Class Diagram (attributes and methods)

This diagram refines the data-model class diagram (D7). It adds:
- **Methods** taken from the sequence diagrams (D12) and use cases.
- **Control classes:** InventoryService, AIAgent, LLMGateway.
- **Boundary classes:** ApiServer and the UI screens.
- **Data access:** Database.

Visibility: `+` public, `-` private. Derived attributes appear as query methods.

## 15.1 Entity classes

```mermaid
classDiagram
  direction LR
  class Supplier {
    +supplierId : int
    +name : string
    +contactInfo : string
    +leadTimeDays : int
    +rating : decimal
    +expectedDeliveryFrom(orderDate) date
  }
  class Product {
    +productId : int
    +sku : string
    +name : string
    +category : Category
    +unitOfMeasure : string
    +unitPrice : decimal
    +reorderThreshold : int
    +storageType : StorageType
    +onHand() int
    +onOrder() int
    +averageDailyDemand(days) decimal
    +daysOfCover() decimal
    +reorderPoint() int
    +targetLevel() int
    +recommendedQuantity() int
    +stockStatus() StockStatus
  }
  class StorageLocation {
    +locationId : int
    +name : string
    +capacityUnits : int
    +locationType : StorageType
    +usedUnits() int
    +freeCapacity() int
    +accepts(product, qty) bool
  }
  class InventoryRecord {
    +inventoryId : int
    +quantityOnHand : int
    +lastUpdated : datetime
    +add(qty)
    +remove(qty)
  }
  class ReplenishmentCart {
    +cartId : int
    +status : CartStatus
    +aiSummary : string
    +aiMode : string
    +triggerSource : TriggerSource
    +createdAt : datetime
    +reviewedAt : datetime
    +addLine(product, qty, reason)
    +updateLine(lineId, qty)
    +removeLine(lineId)
    +total() decimal
    +linesBySupplier() Map
    +approve(user)
    +reject(user)
    +supersede()
  }
  class CartLine {
    +cartLineId : int
    +recommendedQuantity : int
    +orderQuantity : int
    +unitPrice : decimal
    +reason : string
    +subtotal() decimal
  }
  class PurchaseOrder {
    +poId : int
    +orderDate : date
    +expectedDelivery : date
    +status : POStatus
    +totalAmount : decimal
    +delayFlag : bool
    +aiSummary : string
    +poEmailSubject : string
    +poEmailBody : string
    +claimSubject : string
    +claimBody : string
    +poNumber() string
    +isDelayed() bool
    +advanceTo(status) bool
    +reschedule(newDate)
    +cancel(user)
    +markReceived()
    +completeIfStored()
    +addEvent(status, message, source)
  }
  class POLine {
    +poLineId : int
    +quantityOrdered : int
    +unitPrice : decimal
    +quantityReceived : int
    +quantityDamaged : int
    +receivingNote : string
    +recommendationReason : string
    +storageConfirmed : bool
    +confirmedAt : datetime
    +missingQuantity() int
    +overQuantity() int
    +recordReceipt(received, damaged, note)
    +confirmStorage(location, user)
  }
  class OrderEvent {
    +eventId : int
    +status : POStatus
    +message : string
    +source : EventSource
    +timestamp : datetime
  }
  class InventoryTransaction {
    +transactionId : int
    +type : TransactionType
    +signedQuantity : int
    +reference : string
    +timestamp : datetime
  }
  class AgentLogEntry {
    +logId : int
    +task : AgentTask
    +aiMode : string
    +outputSummary : string
    +timestamp : datetime
  }
  class User {
    +userId : int
    +username : string
    +fullName : string
    +role : Role
    -passwordHash : string
    -passwordSalt : string
    +verifyPassword(pw) bool
    +canApprove() bool
  }
  class Session {
    +token : string
    +createdAt : datetime
    +isValid() bool
  }

  Supplier "1" -- "0..*" Product
  Product "1" -- "0..*" InventoryRecord
  StorageLocation "1" -- "0..*" InventoryRecord
  ReplenishmentCart "1" *-- "0..*" CartLine
  CartLine "0..*" --> "1" Product
  ReplenishmentCart "0..1" -- "0..*" PurchaseOrder
  Supplier "1" -- "0..*" PurchaseOrder
  PurchaseOrder "1" *-- "1..*" POLine
  POLine "0..*" --> "1" Product
  POLine "0..*" --> "0..1" StorageLocation : recommended / stored in
  PurchaseOrder "1" *-- "0..*" OrderEvent
  Product "1" -- "0..*" InventoryTransaction
  User "1" -- "0..*" PurchaseOrder : approves
  User "1" -- "0..*" Session
```

## 15.2 Control, boundary and data-access classes

```mermaid
classDiagram
  direction TB
  class ReplenishmentUI {
    <<boundary>>
    +showCart(cart)
    +onQuantityChange(lineId, qty)
    +onApprove()
    +onReject()
  }
  class OrderTrackingUI {
    <<boundary>>
    +showOrder(order)
    +onInterpretMessage(text)
    +onSummarize()
    +onCancel()
  }
  class ReceivingUI {
    <<boundary>>
    +showQueue(orders)
    +onConfirmReceipt(lines)
    +onScan(lineId, sku)
    +onConfirmStorage(lineId, locationId)
  }
  class ApiServer {
    <<boundary>>
    -routes : Route[]
    +route(method, pattern, roles, handler)
    +authenticate(request) User
    +authorize(user, roles)
    +login(username, password) Session
    +logout(token)
  }
  class InventoryService {
    <<control>>
    +getDashboard() Dashboard
    +listProducts() StockMetric[]
    +recordSale(productId, qty, user) SaleResult
    +autoMonitor(trigger) MonitorResult
    +generateCart(trigger) ReplenishmentCart
    +getCurrentCart() ReplenishmentCart
    +addCartItem(productId, qty) ReplenishmentCart
    +updateCartItem(cartId, lineId, qty) ReplenishmentCart
    +removeCartItem(cartId, lineId) ReplenishmentCart
    +approveCart(cartId, user) PurchaseOrder[]
    +rejectCart(cartId, user) ReplenishmentCart
    +listOrders() PurchaseOrder[]
    +getOrder(poId) PurchaseOrder
    +processSupplierMessage(poId, text) Interpretation
    +simulateSupplierUpdate(poId, forceDelay) PurchaseOrder
    +summarizeOrder(poId) OrderSummary
    +cancelOrder(poId, user) PurchaseOrder
    +receiveOrder(poId, lines, user) ReceiveResult
    +recommendStorageForOrder(poId) PurchaseOrder
    +confirmStorage(poId, lineId, locationId, sku, user) PurchaseOrder
    -completeIfStored(poId)
    -addEvent(poId, status, message, source)
  }
  class AIAgent {
    <<control>>
    +policy : ReorderPolicy
    +computeStockMetrics() StockMetric[]
    +generateReplenishmentCart() CartDraft
    +draftSupplierEmail(po) Email
    +interpretSupplierMessage(po, text) Interpretation
    +summarizeOrder(order, events) OrderSummary
    +describeDiscrepancies(lines) string
    +draftDiscrepancyClaim(po, lines) Email
    +recommendStorage(items) StorageRecommendation[]
    +locationUsage() LocationUsage[]
    -validateCartItems(items, candidates) CartLine[]
    -ruleInterpret(po, text) Interpretation
    -ruleReason(metric) string
    -log(task, mode, summary)
  }
  class LLMGateway {
    <<control>>
    +provider() Provider
    +modeLabel() string
    +completeJSON(system, user, maxTokens) object
    -parseJSON(text) object
  }
  class Scheduler {
    <<control>>
    +intervalMinutes : int
    +start()
  }
  class Database {
    <<data access>>
    +all(sql, params) Row[]
    +one(sql, params) Row
    +run(sql, params) Result
    +transaction(fn)
    +initDatabase(reset)
  }

  ReplenishmentUI ..> ApiServer
  OrderTrackingUI ..> ApiServer
  ReceivingUI ..> ApiServer
  ApiServer --> InventoryService
  Scheduler --> InventoryService : autoMonitor("scheduled")
  InventoryService --> AIAgent
  InventoryService --> Database
  AIAgent --> LLMGateway
  AIAgent --> Database : tools (read)
```

## 15.3 Traceability of key methods
| Method | Sequence diagram (D12) | Use case (D5) | Contract (D16) |
|---|---|---|---|
| `InventoryService.autoMonitor` | — (trigger) | UC-1 | Contract 1 |
| `InventoryService.approveCart` | 12.1 | UC-2, UC-3 | Contract 2 |
| `InventoryService.processSupplierMessage` | 12.2 | UC-4 | Contract 3 |
| `InventoryService.receiveOrder` | 12.3 | UC-5, UC-8 | Contract 4 |
| `InventoryService.confirmStorage` | 12.3 | UC-6, UC-7 | Contract 5 |

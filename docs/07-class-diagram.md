# Deliverable 7 — Data Model: Class Diagram (without methods)

Derived from the data dictionary (Deliverable 6). Each data store becomes a class; repeating groups become associated classes (*Cart Line → CartLine*, *PO Line → POLine*); selections become enumerations. Methods are added in Deliverable 15.

```mermaid
classDiagram
  direction LR
  class Supplier {
    supplierId : int
    name : string
    contactInfo : string
    leadTimeDays : int
    rating : decimal
  }
  class Product {
    productId : int
    sku : string
    name : string
    category : Category
    unitOfMeasure : string
    unitPrice : decimal
    reorderThreshold : int
    storageType : StorageType
  }
  class StorageLocation {
    locationId : int
    name : string
    capacityUnits : int
    locationType : StorageType
  }
  class InventoryRecord {
    inventoryId : int
    quantityOnHand : int
    lastUpdated : datetime
  }
  class ReplenishmentCart {
    cartId : int
    status : CartStatus
    aiSummary : string
    aiMode : string
    triggerSource : TriggerSource
    createdAt : datetime
    reviewedAt : datetime
  }
  class CartLine {
    cartLineId : int
    recommendedQuantity : int
    orderQuantity : int
    unitPrice : decimal
    reason : string
  }
  class PurchaseOrder {
    poId : int
    orderDate : date
    expectedDelivery : date
    status : POStatus
    totalAmount : decimal
    delayFlag : boolean
    aiSummary : string
    poEmailSubject : string
    poEmailBody : string
    claimSubject : string
    claimBody : string
  }
  class POLine {
    poLineId : int
    quantityOrdered : int
    unitPrice : decimal
    quantityReceived : int
    quantityDamaged : int
    receivingNote : string
    recommendationReason : string
    storageConfirmed : boolean
    confirmedAt : datetime
  }
  class OrderEvent {
    eventId : int
    status : POStatus
    message : string
    source : EventSource
    timestamp : datetime
  }
  class InventoryTransaction {
    transactionId : int
    type : TransactionType
    signedQuantity : int
    reference : string
    timestamp : datetime
  }
  class AgentLogEntry {
    logId : int
    task : AgentTask
    aiMode : string
    outputSummary : string
    timestamp : datetime
  }
  class User {
    userId : int
    username : string
    fullName : string
    role : Role
    passwordHash : string
    passwordSalt : string
  }
  class Session {
    token : string
    createdAt : datetime
  }

  class Category {
    <<enumeration>>
    Dairy
    Grains
    Pantry
    Frozen
    Household
  }
  class StorageType {
    <<enumeration>>
    Chilled
    Frozen
    Dry
    Ambient
  }
  class POStatus {
    <<enumeration>>
    Sent
    Confirmed
    InTransit
    Delivered
    Received
    Completed
    Cancelled
  }
  class CartStatus {
    <<enumeration>>
    Draft
    Approved
    Rejected
    Superseded
  }

  Supplier "1" -- "0..*" Product : supplies
  Product "1" -- "0..*" InventoryRecord : stocked as
  StorageLocation "1" -- "0..*" InventoryRecord : holds
  ReplenishmentCart "1" *-- "0..*" CartLine : contains
  CartLine "0..*" -- "1" Product : for
  ReplenishmentCart "0..1" -- "0..*" PurchaseOrder : approved into
  Supplier "1" -- "0..*" PurchaseOrder : receives
  PurchaseOrder "1" *-- "1..*" POLine : contains
  POLine "0..*" -- "1" Product : for
  POLine "0..*" -- "0..1" StorageLocation : recommended
  POLine "0..*" -- "0..1" StorageLocation : stored in
  PurchaseOrder "1" *-- "0..*" OrderEvent : timeline
  Product "1" -- "0..*" InventoryTransaction : moved by
  StorageLocation "0..1" -- "0..*" InventoryTransaction : at
  User "0..1" -- "0..*" ReplenishmentCart : reviews
  User "1" -- "0..*" PurchaseOrder : approves
  User "0..1" -- "0..*" POLine : confirms storage
  User "0..1" -- "0..*" InventoryTransaction : performs
  User "1" -- "0..*" Session : opens
```

## Notes
- **Composition** (◆): CartLine, POLine and OrderEvent cannot exist without their cart/order.
- **Enumerations** come from the selection `[ | ]` definitions in the data dictionary (TriggerSource, EventSource, TransactionType, AgentTask and Role are defined there in the same way; omitted from the drawing for space).
- **Derived attributes** (On Hand, Days Of Cover, Reorder Point, Is Delayed, Free Capacity) are not stored; they appear as operations in the complete class diagram (Deliverable 15).

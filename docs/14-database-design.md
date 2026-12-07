# Deliverable 14 — Database Design

Relational design derived from the data dictionary (D6) and class diagram (D7). Notation: **PK** primary key, **FK** foreign key, **UK** unique, **NN** not null, **CK** check constraint, **DF** default. The prototype implements this schema in SQLite ([app/db.js](../app/db.js)); types map directly to PostgreSQL (`INTEGER`→`INTEGER/IDENTITY`, `REAL`→`NUMERIC(10,2)`, `TEXT` dates→`DATE/TIMESTAMPTZ`).

## 14.1 Entity-relationship diagram

```mermaid
erDiagram
  SUPPLIER ||--o{ PRODUCT : supplies
  SUPPLIER ||--o{ PURCHASE_ORDER : receives
  PRODUCT ||--o{ INVENTORY : "stocked as"
  STORAGE_LOCATION ||--o{ INVENTORY : holds
  REPLENISHMENT_CART ||--o{ CART_ITEM : contains
  PRODUCT ||--o{ CART_ITEM : "proposed in"
  REPLENISHMENT_CART |o--o{ PURCHASE_ORDER : "approved into"
  PURCHASE_ORDER ||--|{ PURCHASE_ORDER_ITEM : contains
  PRODUCT ||--o{ PURCHASE_ORDER_ITEM : "ordered as"
  STORAGE_LOCATION |o--o{ PURCHASE_ORDER_ITEM : "recommended / stored in"
  PURCHASE_ORDER ||--o{ ORDER_EVENT : "timeline"
  PRODUCT ||--o{ INVENTORY_TRANSACTION : "moved by"
  STORAGE_LOCATION |o--o{ INVENTORY_TRANSACTION : at
  APP_USER ||--o{ SESSION : opens
  APP_USER |o--o{ REPLENISHMENT_CART : reviews
  APP_USER |o--o{ PURCHASE_ORDER : approves
  APP_USER |o--o{ PURCHASE_ORDER_ITEM : "confirms storage"
  APP_USER |o--o{ INVENTORY_TRANSACTION : performs

  SUPPLIER {
    int supplier_id PK
  }
  PRODUCT {
    int product_id PK
    int supplier_id FK
  }
  STORAGE_LOCATION {
    int location_id PK
  }
  INVENTORY {
    int inventory_id PK
    int product_id FK
    int storage_location_id FK
  }
  REPLENISHMENT_CART {
    int cart_id PK
    int reviewed_by FK
  }
  CART_ITEM {
    int cart_item_id PK
    int cart_id FK
    int product_id FK
  }
  PURCHASE_ORDER {
    int po_id PK
    int supplier_id FK
    int cart_id FK
    int created_by FK
  }
  PURCHASE_ORDER_ITEM {
    int item_id PK
    int po_id FK
    int product_id FK
  }
  ORDER_EVENT {
    int event_id PK
    int po_id FK
  }
  INVENTORY_TRANSACTION {
    int txn_id PK
    int product_id FK
  }
  AGENT_LOG {
    int log_id PK
  }
  APP_USER {
    int user_id PK
  }
  SESSION {
    text token PK
    int user_id FK
  }
```

## 14.2 Tables

### SUPPLIER
| Attribute | Type | Key | Constraints |
|---|---|---|---|
| supplier_id | INTEGER | **PK** | auto-increment |
| name | TEXT | UK | NN |
| contact_info | TEXT | | |
| lead_time | INTEGER | | NN, DF 3, CK `lead_time >= 0` |
| rating | REAL | | CK `rating BETWEEN 0 AND 5` |

### PRODUCT
| Attribute | Type | Key | Constraints |
|---|---|---|---|
| product_id | INTEGER | **PK** | auto-increment |
| sku | TEXT | UK | NN (barcode value) |
| name | TEXT | | NN |
| category | TEXT | | NN |
| unit | TEXT | | NN |
| unit_price | REAL | | NN, CK `unit_price >= 0` |
| reorder_threshold | INTEGER | | NN, DF 0, CK `>= 0` |
| storage_type | TEXT | | NN (Chilled/Frozen/Dry/Ambient) |
| supplier_id | INTEGER | **FK** → SUPPLIER(supplier_id) | NN |

### STORAGE_LOCATION
| Attribute | Type | Key | Constraints |
|---|---|---|---|
| location_id | INTEGER | **PK** | auto-increment |
| name | TEXT | UK | NN |
| capacity | INTEGER | | NN, CK `capacity > 0` |
| location_type | TEXT | | NN (same domain as product.storage_type) |

### INVENTORY
| Attribute | Type | Key | Constraints |
|---|---|---|---|
| inventory_id | INTEGER | **PK** | auto-increment |
| product_id | INTEGER | **FK** → PRODUCT | NN |
| quantity_on_hand | INTEGER | | NN, DF 0, CK `>= 0` |
| storage_location_id | INTEGER | **FK** → STORAGE_LOCATION | NN |
| last_updated | TEXT (timestamp) | | NN |
| | | UK (product_id, storage_location_id) | one row per product per location |

### REPLENISHMENT_CART
| Attribute | Type | Key | Constraints |
|---|---|---|---|
| cart_id | INTEGER | **PK** | auto-increment |
| status | TEXT | | NN, CK `IN ('Draft','Approved','Rejected','Superseded')` |
| summary | TEXT | | AI summary |
| ai_mode | TEXT | | NN (engine that produced the cart) |
| trigger_source | TEXT | | NN, DF 'manual', CK `IN ('manual','low_stock','scheduled')` |
| created_at | TEXT (timestamp) | | NN |
| reviewed_by | INTEGER | **FK** → APP_USER | null until approved/rejected |
| reviewed_at | TEXT (timestamp) | | |

### CART_ITEM
| Attribute | Type | Key | Constraints |
|---|---|---|---|
| cart_item_id | INTEGER | **PK** | auto-increment |
| cart_id | INTEGER | **FK** → REPLENISHMENT_CART | NN, ON DELETE CASCADE |
| product_id | INTEGER | **FK** → PRODUCT | NN |
| recommended_qty | INTEGER | | NN, DF 0 |
| quantity | INTEGER | | NN, CK `quantity > 0` |
| unit_price | REAL | | NN (price snapshot) |
| reason | TEXT | | AI reason |
| | | UK (cart_id, product_id) | a product appears once per cart |

### PURCHASE_ORDER
| Attribute | Type | Key | Constraints |
|---|---|---|---|
| po_id | INTEGER | **PK** | auto-increment; shown as PO-0001 |
| supplier_id | INTEGER | **FK** → SUPPLIER | NN |
| cart_id | INTEGER | **FK** → REPLENISHMENT_CART | nullable |
| order_date | TEXT (date) | | NN |
| expected_delivery | TEXT (date) | | NN; application rule ≥ order_date |
| status | TEXT | | NN, CK `IN ('Sent','Confirmed','In Transit','Delivered','Received','Completed','Cancelled')` |
| total_amount | REAL | | NN, DF 0 |
| delay_flag | INTEGER | | NN, DF 0 (0/1) |
| ai_summary | TEXT | | |
| po_email_subject, po_email_body | TEXT | | AI-written PO email |
| claim_subject, claim_body | TEXT | | AI-written discrepancy claim |
| created_by | INTEGER | **FK** → APP_USER | approving manager |

### PURCHASE_ORDER_ITEM
| Attribute | Type | Key | Constraints |
|---|---|---|---|
| item_id | INTEGER | **PK** | auto-increment |
| po_id | INTEGER | **FK** → PURCHASE_ORDER | NN, ON DELETE CASCADE |
| product_id | INTEGER | **FK** → PRODUCT | NN |
| quantity_ordered | INTEGER | | NN, CK `> 0` |
| unit_price | REAL | | NN |
| quantity_received | INTEGER | | CK `>= 0`; null until received |
| quantity_damaged | INTEGER | | NN, DF 0, CK `>= 0` |
| receive_note | TEXT | | |
| recommended_location_id | INTEGER | **FK** → STORAGE_LOCATION | AI recommendation |
| recommendation_reason | TEXT | | |
| storage_location_id | INTEGER | **FK** → STORAGE_LOCATION | confirmed location |
| storage_confirmed | INTEGER | | NN, DF 0 (0/1) |
| confirmed_by | INTEGER | **FK** → APP_USER | |
| confirmed_at | TEXT (timestamp) | | |

### ORDER_EVENT
| Attribute | Type | Key | Constraints |
|---|---|---|---|
| event_id | INTEGER | **PK** | auto-increment |
| po_id | INTEGER | **FK** → PURCHASE_ORDER | NN, ON DELETE CASCADE |
| status | TEXT | | NN |
| message | TEXT | | NN |
| source | TEXT | | NN, CK `IN ('system','supplier','agent','user')` |
| created_at | TEXT (timestamp) | | NN |

### INVENTORY_TRANSACTION
| Attribute | Type | Key | Constraints |
|---|---|---|---|
| txn_id | INTEGER | **PK** | auto-increment |
| product_id | INTEGER | **FK** → PRODUCT | NN |
| location_id | INTEGER | **FK** → STORAGE_LOCATION | |
| txn_type | TEXT | | NN, CK `IN ('sale','receipt','adjustment')` |
| quantity | INTEGER | | NN (negative = sale) |
| reference | TEXT | | PO number / "POS daily sales" |
| user_id | INTEGER | **FK** → APP_USER | |
| created_at | TEXT (timestamp) | | NN; **index** (product_id, txn_type, created_at) |

### AGENT_LOG
| Attribute | Type | Key | Constraints |
|---|---|---|---|
| log_id | INTEGER | **PK** | auto-increment |
| task | TEXT | | NN |
| mode | TEXT | | NN |
| summary | TEXT | | NN |
| created_at | TEXT (timestamp) | | NN |

### APP_USER
| Attribute | Type | Key | Constraints |
|---|---|---|---|
| user_id | INTEGER | **PK** | auto-increment |
| username | TEXT | UK | NN |
| full_name | TEXT | | NN |
| role | TEXT | | NN, CK `IN ('manager','staff')` |
| password_hash | TEXT | | NN (scrypt) |
| salt | TEXT | | NN |

### SESSION
| Attribute | Type | Key | Constraints |
|---|---|---|---|
| token | TEXT | **PK** | random 48-hex |
| user_id | INTEGER | **FK** → APP_USER | NN, ON DELETE CASCADE |
| created_at | TEXT (timestamp) | | NN |

## 14.3 Business-rule constraints enforced by the application
| Rule | Enforced in |
|---|---|
| Only one Draft cart at a time (older drafts become Superseded) | `generateCart` |
| PO status moves only forward along Sent → Confirmed → In Transit → Delivered → Received → Completed | `processSupplierMessage`, `receiveOrder`, `completeIfStored` |
| Storage location type must equal product storage type; quantity ≤ free capacity | `confirmStorage` |
| Scanned SKU must equal product SKU | `confirmStorage` |
| Stock and receipt transaction written atomically | DB transaction in `confirmStorage` |

## 14.4 Normalization
All tables are in **3NF**: every non-key attribute depends on the key, the whole key and nothing but the key. Derived values (on hand totals, days of cover, delay status, free capacity) are computed at query time, not stored. Prices on CART_ITEM and PURCHASE_ORDER_ITEM, and PURCHASE_ORDER.total_amount, are deliberate **historical snapshots**.

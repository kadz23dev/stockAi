# StockMind AI — API and Service Contract

The application uses **Next.js JSON Route Handlers** (`app/api/**`) for all mutations and API operations, **Server Components** for initial page data reads, and **shared domain services** with **Zod** validation.

## Common rules
- Authenticate every private operation.
- Resolve store membership server-side and validate the `stockmind_active_store_id` HTTP-only cookie (`Secure` in production, `SameSite=Lax`, `Path=/`) against `store_members` on every request. Never trust the cookie or browser-supplied `storeId`/`role` as authorization.
- Enforce role permissions (`owner` vs `inventory_manager`).
- Validate inputs with Zod, including unit-based quantity precision (integers for `piece`, `bottle`, `pack`, `carton`; up to 3 decimals for `kg`, `g`, `L`, `ml`; reject invalid precision rather than rounding).
- Return consistent success/error shapes.
- Do not expose database internals or secrets.
- Paginate collection endpoints.

## Suggested contracts

### Stores & Context
- `GET /api/stores` (list stores the authenticated user belongs to)
- `POST /api/stores` (create store; assigns creator as `owner` and sets `stockmind_active_store_id`)
- `POST /api/stores/active` (validates membership and sets `stockmind_active_store_id` cookie)
- `PATCH /api/stores/settings` (`owner` only)

### Categories & Suppliers
- `GET /api/categories`, `POST /api/categories`, `PATCH /api/categories/:id`, `DELETE /api/categories/:id`
- `GET /api/suppliers`, `POST /api/suppliers`, `PATCH /api/suppliers/:id`, `DELETE /api/suppliers/:id`

### Products
- `GET /api/products?query=&category=&page=&pageSize=`
- `POST /api/products`
- `PATCH /api/products/:id`
- `DELETE /api/products/:id` (prefer archive/deactivate if referenced by history)

Create product input:
```json
{
  "name": "Whole Milk 500ml",
  "sku": "DAIRY-001",
  "unit": "bottle",
  "unitCost": 25,
  "sellingPrice": 32,
  "safetyStock": 10,
  "supplierId": "uuid"
}
```

### Sales
- `POST /api/sales`

Input:
```json
{
  "idempotencyKey": "client-generated-unique-key",
  "items": [
    { "productId": "uuid", "quantity": 2 }
  ]
}
```

The server must determine price rules from trusted product/store data or validate an authorized override. Client-provided totals are not trusted.

### Batches, Adjustments & Waste
- `GET /api/batches?productId=&page=&pageSize=`
- `POST /api/batches` (opening stock / manual batch entry; creates `stock_movements` row)
- `POST /api/stock-adjustments` (requires `idempotencyKey`, `productId`, `batchId`, `quantityDelta`, `reason`; atomic with append-only `stock_movements`)
- `POST /api/waste` (requires `idempotencyKey`, `productId`, `batchId`, `quantity`, `reason`; atomic batch deduction + `waste_records` + `stock_movements`)

### Purchase orders
- `GET /api/purchase-orders`
- `POST /api/purchase-orders`
- `PATCH /api/purchase-orders/:id/status` (validates transitions, e.g., `draft` -> `ordered` or `cancelled`)
- `POST /api/purchase-orders/:id/receive`

Receiving input:
```json
{
  "idempotencyKey": "client-generated-unique-key",
  "items": [
    {
      "purchaseOrderItemId": "uuid",
      "quantityReceived": 10,
      "unitCost": 24.5,
      "batchCode": "BATCH-2026-01",
      "expiryDate": "2026-01-31"
    }
  ]
}
```

Validate remaining receivable quantity and transactionally create new batches (preserving historical batch costs), receipt records, append-only movements, and order status.

### Analytics
- `GET /api/analytics/overview?from=&to=`
- `GET /api/analytics/demand?productId=&days=`
- `GET /api/analytics/risks`

All values must be derived from store-scoped database records and include a clear date window.

### Recommendations
- `GET /api/recommendations`
- `POST /api/recommendations/:id/review`

Recommendation review actions may include `approved_for_draft_po` or `dismissed`. Approval must not silently send an order to a supplier.

### AI insights (optional)
- `POST /api/ai/insights`

Input:
```json
{
  "question": "Which products should I review for replenishment?"
}
```

Server retrieves authorized summaries and sends only the minimum required context to the model. AI output is advisory. It cannot execute database writes.

## Standard response shape
Success:
```json
{
  "data": {},
  "meta": {}
}
```

Error:
```json
{
  "error": {
    "code": "INSUFFICIENT_STOCK",
    "message": "The requested quantity exceeds available stock."
  }
}
```

Use suitable HTTP status codes. Avoid exposing stack traces, SQL, internal IDs of unrelated tenants, or provider credentials.

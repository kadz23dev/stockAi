# StockMind AI — User Flows

## Flow 1: First-time store setup
1. Visitor opens the application.
2. Visitor creates an account or signs in.
3. User creates a store (or selects an existing store; store invitations are P2).
4. System creates `owner` store membership and sets the validated `stockmind_active_store_id` HTTP-only cookie.
5. User lands on setup guidance or an empty dashboard.
6. User adds supplier, product (with unit category), and opening stock.
7. Dashboard updates from persisted records.

**Failure states:** duplicate SKU, invalid values, no permission, network failure.

## Flow 2: Record a sale
1. Inventory manager opens Sales.
2. Searches and selects product.
3. Enters quantity.
4. UI shows available stock.
5. User confirms.
6. Server authenticates, validates `stockmind_active_store_id`, and authorizes.
7. Transaction allocates eligible non-expired batches FEFO (`expiry_date >= store_local_today` or `NULL`; batches expiring today are sellable with an urgent warning).
8. Sale, allocations, batch deductions, and append-only stock movements commit atomically with `idempotencyKey`.
9. UI shows receipt/confirmation and updated quantity.

**Failure states:** insufficient stock, invalid quantity, stale stock, duplicate request, database failure.

## Flow 3: Review replenishment
1. User opens Insights or Reorder.
2. System loads demand history and current inventory position.
3. User sees products sorted by urgency.
4. User opens a recommendation.
5. System shows daily demand, lead time, safety stock, incoming quantity, target stock, and suggested quantity.
6. User creates a draft purchase order or dismisses recommendation.
7. No external order is placed automatically.

## Flow 4: Receive purchase order
1. User opens an ordered purchase order.
2. User enters received quantities and optional batch/expiry data.
3. Server checks `idempotencyKey` and remaining quantity.
4. Transaction creates new batches (preserving historical batch costs), receipt records, and append-only stock movement ledger rows.
5. Purchase order status updates.
6. Dashboard and recommendations refresh.

## Flow 5: Review expiry risk
1. User opens Expiry Insights.
2. System lists batches by expiry date and risk.
3. Each row shows batch quantity, days remaining, estimated demand before expiry, potential excess, and cost exposure.
4. User can inspect, take action, or record actual waste.
5. Actual waste is recorded separately from estimated exposure.

## Flow 6: Ask AI copilot (optional)
1. User asks a business question.
2. Server validates request and resolves store membership.
3. Server retrieves relevant authorized metrics.
4. AI explains those facts and identifies uncertainty.
5. UI displays answer and data period.
6. User manually navigates to the relevant workflow to take action.

AI cannot mutate inventory or create/approve orders.

# StockMind AI — Product Requirements Document

**Version:** 1.0  
**Status:** Hackathon MVP specification  
**Product:** StockMind AI  
**Vertical:** Industrial / Business Environment  
**Primary market:** Small grocery stores and mini-supermarkets

## 1. Product summary

StockMind AI is an inventory decision-support application for small retail businesses. It combines inventory records, sales history, batch expiry tracking, supplier lead times, and purchase-order status to help store operators make better replenishment and waste-prevention decisions.

**Product promise:** Don't just track inventory. Predict what you need, prevent what you lose.

StockMind is not an ERP replacement, accounting system, point-of-sale terminal, or autonomous purchasing agent. It provides explainable recommendations that a human operator reviews and approves.

## 2. Problem statement

Small retailers often make replenishment decisions using spreadsheets, manual counts, or intuition. Sales, stock, expiry dates, and supplier lead times may be recorded in separate places or not recorded consistently. This creates four recurring problems:

1. **Stockouts:** popular products become unavailable before replenishment arrives.
2. **Overstocking:** excess inventory ties up working capital and can become unsellable.
3. **Expiry and waste:** perishable stock is not always rotated or identified early enough.
4. **Low decision visibility:** owners cannot easily see which products need action, why, and what the likely financial exposure is.

The product addresses these operational problems with a single, auditable workflow.

## 3. Goals and measurable outcomes

### Product goals
- Give a store owner a trustworthy view of stock health.
- Identify products that may stock out before the next delivery.
- Identify batches that may expire before expected sale.
- Calculate suggested reorder quantities from transparent rules.
- Preserve a traceable history of stock changes.
- Explain every recommendation with its input data and calculation.

### Demo success measures
Use clearly labelled synthetic data to demonstrate:
- at least 40 products across at least 6 categories;
- at least 60 days of sample sales history;
- batches with varied expiry dates;
- suppliers with different lead times;
- examples of healthy, low-stock, overstocked, and expiry-risk products;
- an end-to-end sale → stock deduction → updated risk → reorder recommendation workflow.

These are demo acceptance targets, not claims about a real store.

## 4. Users and roles

### Store owner (`owner`)
- Full store access: manages store settings, memberships and roles, products, categories, suppliers, inventory, purchasing, and reports.
- Views all store-level analytics.
- Approves or dismisses recommendations.
- Can export reports (P1).

### Inventory manager (`inventory_manager`)
- Views dashboard, inventory, and alerts.
- Manages permitted products and batches.
- Records sales and performs authorized stock adjustments and waste records.
- Manages suppliers and purchase orders.
- Views operational analytics.
- Cannot manage store membership, roles, or owner-only settings.

Permissions must be enforced on the server and database, not only by hiding UI controls.

## 5. MVP scope

### P0 — Must work for submission
1. Authentication and store membership.
2. Store-scoped product and category CRUD.
3. Batch-level inventory with expiry dates.
4. Sales recording with atomic stock deduction.
5. Stock movement ledger.
6. Supplier directory and lead-time fields.
7. Purchase orders and receipt workflow.
8. Deterministic demand estimate and reorder-point calculation.
9. Expiry-risk and overstock analysis.
10. Dashboard with live database-derived metrics.
11. Search, filtering, pagination, loading, empty, and error states.
12. Automated tests for critical business logic and workflows.
13. Secure production deployment and documented demo credentials or demo onboarding.

### P1 — Include if P0 is stable
- AI business copilot grounded in authorized database summaries.
- CSV exports / Reports.
- Advanced analytics (e.g., forecast-vs-actual chart, inventory health score with visible explanation, printable purchase order).

### P2 — Future / post-MVP enhancements
- Store invitations.
- Advanced supplier metrics.
- Additional integrations.

### Out of scope
- Inventory reservations (not part of MVP).
- Live POS integrations.
- IoT shelves, barcode hardware integrations, or sensor ingestion.
- Autonomous supplier ordering or payments.
- Claims of machine-learning accuracy without evaluation data.
- Multi-country tax/accounting compliance.
- Native mobile applications.
- Prescription medicine or controlled-goods workflows.

## 6. Core user journeys

### Journey A: Set up inventory
1. User signs in.
2. User creates or enters a store.
3. User adds a product, supplier, and opening stock batch.
4. System records an opening-stock movement.
5. Product appears in inventory and dashboard metrics.

### Journey B: Record a sale
1. User selects a product and enters a valid quantity.
2. Server verifies store access and sufficient sellable stock.
3. Server allocates stock using FEFO where batches are tracked.
4. Sale, sale items, batch deductions, and stock movements commit atomically.
5. Dashboard and recommendations reflect the new stock state.

### Journey C: Review reorder recommendation
1. System estimates daily demand from historical sales.
2. System calculates lead-time demand and safety stock.
3. System subtracts on-hand and eligible on-order stock.
4. User sees the formula inputs, reason, suggested quantity, and estimated cost.
5. User can create a draft purchase order or dismiss the recommendation.

### Journey D: Prevent expiry waste
1. System reads batch expiry dates and remaining quantities.
2. It estimates demand before each batch expires.
3. It flags potential excess and displays the assumptions.
4. User can review, mark an action, or record waste after actual disposal.

## 7. Functional requirements

| ID | Requirement | Priority | Acceptance evidence |
|---|---|---:|---|
| FR-01 | Authenticate users | P0 | Valid login works; invalid login rejected |
| FR-02 | Enforce store membership | P0 | Cross-store reads/writes are denied |
| FR-03 | Create/update/archive products | P0 | Changes persist and validate |
| FR-04 | Track inventory batches | P0 | Quantity, cost, and expiry persist |
| FR-05 | Record sales | P0 | Stock and ledger update atomically |
| FR-06 | Track stock movements | P0 | Every stock-changing action has a ledger row |
| FR-07 | Manage suppliers | P0 | Supplier CRUD is store-scoped |
| FR-08 | Manage purchase orders | P0 | Draft, ordered, partially received, received, cancelled states |
| FR-09 | Estimate demand | P0 | Formula and data window are visible |
| FR-10 | Calculate reorder point | P0 | Lead time and safety stock are shown |
| FR-11 | Detect expiry risk | P0 | Batch-level expiry exposure is shown |
| FR-12 | Show dashboard | P0 | KPIs are derived from database records |
| FR-13 | Search/filter/paginate | P0 | Works on realistic list sizes |
| FR-14 | Export report | P1 | CSV values match filtered data |
| FR-15 | AI insights | P1 | Uses authorized, retrieved facts; no fabricated figures |

## 8. Non-functional requirements
- Security: enforce authentication, authorization, tenant isolation, and server-side validation.
- Reliability: stock-changing operations must be transactional.
- Performance: paginate long lists and aggregate metrics efficiently.
- Accessibility: target WCAG 2.2 AA for core flows.
- Maintainability: strict TypeScript, modular business logic, migrations, and tests.
- Transparency: identify synthetic/demo data and estimated values.
- Privacy: collect only data needed for store operations.

## 9. Product rules and assumptions
- Each product belongs to one store and one category (category may be optional).
- Stock is represented by batches when expiry or batch cost matters; `inventory_batches.unit_cost` is the source of truth for inventory valuation, while `products.unit_cost` is the default purchase-cost estimate for reorder recommendations.
- Reservations are out of scope for the MVP; `available_stock` equals `sellable_on_hand` (non-expired batches where `expiry_date >= store_local_today` or `expiry_date IS NULL`). Batches with `expiry_date == store_local_today` are sellable but trigger an urgent expiry warning.
- On-order stock is not counted as on-hand; only non-overdue `ordered` and `partially_received` purchase orders count toward expected incoming stock. Draft, cancelled, and overdue POs are excluded from reliable incoming stock (overdue POs are flagged for review).
- Forecasts are estimates, not guarantees.
- If some forecast windows (`D7`, `D14`, `D30`) are unavailable, renormalize available window weights to sum to 1 and mark as low-data; if fewer than 7 complete days exist, show a low-data observed average; if no valid sales history exists, display “insufficient data” and use configured manual stock thresholds (`safety_stock`) only for basic alerts.
- Do not infer actual savings from hypothetical recommendations. Show “potential exposure” or “estimated opportunity” instead.

## 10. Risks
- Synthetic demo data may make forecasts appear more accurate than they are. Label it clearly.
- Inconsistent stock mutations can corrupt inventory. Use transactional database operations and ledger reconciliation.
- Tenant leakage is a critical security risk. Test RLS and server authorization.
- AI can hallucinate. Restrict it to retrieved summaries and prohibit it from changing stock or placing orders.
- A rushed UI can conceal failures. Include explicit loading, empty, validation, and error states.

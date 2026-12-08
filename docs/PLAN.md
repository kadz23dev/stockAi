# StockMind AI — Build Plan and Submission Checklist

**Purpose:** Deliver a functional, secure, tested, accessible, deployable hackathon MVP.  
**Important:** No plan can guarantee a 100/100 score. This plan maximizes evidence against the published evaluation dimensions.

## 1. Build strategy

Build the smallest complete business workflow first:

**Product setup → Opening stock → Sale → Stock deduction → Forecast/reorder calculation → Purchase order → Receipt → Updated inventory.**

Then add batch expiry intelligence, dashboards, reports, and AI explanations.

Do not build a wide set of disconnected screens before the core workflow works.

## 2. Phase plan

### Phase 0 — Repository and project setup
- Create public GitHub repository.
- Configure Git identity and remote.
- Ensure only `main` branch exists.
- Create Next.js + TypeScript application.
- Add `.gitignore`, `.env.example`, README skeleton.
- Install only necessary dependencies.
- Verify clean install and initial build.

**Exit gate:** App runs locally; Git configuration is correct; no secrets committed.

### Phase 1 — Documentation and architecture
- Read all project specification files.
- Create architecture and schema migrations.
- Define roles, tenant model, and stock invariants.
- Define validation schemas and service boundaries.

**Exit gate:** Data model and permissions are reviewed before feature implementation.

### Phase 2 — Authentication and tenant security
- Configure Supabase Auth.
- Implement protected routes.
- Implement store membership and roles.
- Enable RLS on all tenant-owned tables.
- Add two-store isolation tests.

**Exit gate:** User A cannot read or modify User B's store data through UI, API, or direct database access.

### Phase 3 — Inventory foundation
- Product/category CRUD.
- Suppliers.
- Inventory batches.
- Opening stock.
- Stock movement ledger.
- Search, filtering, and pagination.

**Exit gate:** All changes persist and are store-scoped; stock ledger matches batch totals.

### Phase 4 — Sales and procurement
- Implement atomic `record_sale` RPC with FEFO batch allocation (rejecting `expiry_date < store_local_today`, warning on `expiry_date == store_local_today`).
- Reject insufficient stock and invalid unit precision.
- Create purchase orders and safe full/partial receiving (`receive_purchase_order`) preserving historical batch costs.
- Enforce store-scoped idempotency keys on sales, PO receipts, stock adjustments, and waste recording.

**Exit gate:** End-to-end stock lifecycle works and has integration tests.

### Phase 5 — Intelligence engine
- Weighted historical demand estimate with renormalized available-window weights, `< 7` day low-data estimate, and 0-history `insufficient_data` threshold fallback.
- Reorder point and suggested order quantity (no reservations; exclude draft, cancelled, and overdue POs from reliable incoming stock).
- Stockout risk, batch expiry exposure (store-local timezone), overstock (`days_of_supply > 45` or `sellable_on_hand > 2 * target_stock`), and dead-stock (0 sales in 30 complete days) indicators.
- Explain calculation inputs and triggering rules.

**Exit gate:** Pure functions have tests for normal, boundary, and invalid inputs; displayed values match test fixtures.

### Phase 6 — Dashboard and reporting
- Database-derived KPIs.
- Demand trend.
- Prioritized alerts.
- Recent stock movements.
- Inventory table.
- CSV export if time permits.

**Exit gate:** Dashboard metrics reconcile with underlying records.

### Phase 7 — AI copilot (optional after core stability)
- Retrieve store-scoped summary server-side.
- Ask model to explain, not calculate authoritative values.
- Restrict context and prompt size.
- Handle unavailable provider gracefully.
- Prevent model-triggered mutations.

**Exit gate:** Answers use retrieved data, admit missing data, and cannot change inventory.

### Phase 8 — Quality assurance
- Run typecheck and lint.
- Run unit and integration tests.
- Run Playwright journeys.
- Run accessibility checks.
- Manually test keyboard navigation and responsive layouts.
- Test authorization and tenant isolation.
- Test production build.
- Fix all P0 defects.

**Exit gate:** Critical tests pass; no known critical security issue; core journeys work.

### Phase 9 — Deployment and submission
- Apply production migrations.
- Configure production environment variables.
- Deploy to Vercel.
- Test public URL in a private/incognito session.
- Test auth, database reads/writes, and critical workflow.
- Verify no secrets in Git history.
- Verify repository size <10 MB.
- Verify exactly one branch.
- Complete README and submission text.
- Save screenshots and demo walkthrough.

**Exit gate:** Public app is usable and submission artifacts are complete.

## 3. Time allocation for a one-day hackathon

Use this as a percentage of available time, not a promise that every feature fits.

| Workstream | Time share |
|---|---:|
| Setup, schema, auth, RLS | 15% |
| Inventory, batches, ledger | 20% |
| Sales and purchase workflow | 15% |
| Forecasting and risk logic | 15% |
| Dashboard and UX | 12% |
| Tests and security verification | 13% |
| Deployment, README, buffer | 10% |

If time becomes constrained, drop optional AI copilot and advanced reports before dropping security, transactional stock logic, tests, or deployment verification.

## 4. Evaluation evidence matrix

| Published dimension | Evidence to prepare |
|---|---|
| Code Quality | Strict TypeScript, modular domain logic, lint/typecheck, readable structure |
| Security | Auth, server-side role checks, RLS, tenant isolation tests, secret hygiene |
| Efficiency | Pagination, indexes, bounded queries, efficient aggregations, measured build/runtime |
| Testing | Unit, integration, E2E, edge cases, failure-path tests with recorded results |
| Accessibility | Semantic structure, keyboard review, contrast, labels, axe results |
| Problem Statement Alignment | Traceability from retail inventory problems to working features |
| Overall Score | Complete working product, reliable demo, documentation, deployment |

The event's exact weighting and scoring implementation are unknown. Do not assume equal weighting or that a checklist guarantees a particular score.

## 5. Mandatory test scenarios

### Authentication/security
- Unauthenticated user cannot open private pages or APIs.
- Inventory manager cannot change owner-only settings.
- Store A user cannot access Store B products, batches, sales, suppliers, or reports.
- Client-supplied store ID cannot bypass membership checks.
- Secrets are absent from browser bundle and Git repository.

### Inventory/sales
- Product creation rejects invalid values.
- Sale quantity must be positive.
- Sale exceeding available stock is rejected.
- Successful sale decreases stock exactly once.
- Duplicate submission does not double-deduct.
- Every stock change creates a movement record.
- FEFO allocation consumes the earliest eligible expiry batch first.

### Purchasing
- Draft/cancelled order is not counted as incoming stock.
- Receiving stock increases inventory exactly once.
- Invalid status transitions are rejected.
- Partial receipt does not over-receive.

### Intelligence
- No sales history shows a low-data state.
- Zero demand does not produce invalid calculations.
- Lead time of zero/negative is handled according to validation rules.
- Incoming purchase orders affect inventory position correctly.
- Expired batches are not treated as sellable.
- Expiry exposure does not double-count demand across batches.
- Forecast explanation shows the data window and assumptions.

### UX/accessibility
- All primary actions work with keyboard.
- Every form control has an accessible name.
- Errors are associated with fields.
- Statuses include text/icon, not color alone.
- Charts have text summaries.
- Mobile layout has no page-level horizontal overflow.

## 6. Final submission checklist
- [ ] Public GitHub repository
- [ ] Exactly one branch
- [ ] Repository under 10 MB
- [ ] `.env` and secrets excluded
- [ ] README explains problem, vertical, solution, approach, stack, assumptions, setup, tests, and deployment
- [ ] Live deployed URL
- [ ] Production smoke test completed
- [ ] Critical tests run and results recorded
- [ ] Security/RLS checks completed
- [ ] Accessibility checks completed
- [ ] Demo data labelled synthetic
- [ ] No placeholder buttons or broken routes
- [ ] Submission description matches actual implemented functionality

## 7. Recommended demo sequence (3 minutes)
1. Sign in and show store dashboard.
2. Open inventory and show stock status.
3. Record a sale and show stock decrement.
4. Open insights and show explainable demand/reorder recommendation.
5. Show an expiring batch and potential exposure.
6. Create a purchase order and receive stock.
7. Show updated dashboard and stock movement history.

Keep the demo focused on one coherent workflow. Do not spend the demo time explaining every menu item.

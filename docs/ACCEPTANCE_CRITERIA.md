# StockMind AI — Acceptance Criteria and Evaluation Evidence

## 1. Release gates

### Gate A: Functional
- [ ] User can authenticate.
- [ ] User can access only their authorized store.
- [ ] Product CRUD persists.
- [ ] Batches and expiry dates persist.
- [ ] Sales deduct stock exactly once.
- [ ] Insufficient stock is rejected.
- [ ] Stock movements reconcile with inventory changes.
- [ ] Purchase orders can be created and received.
- [ ] Demand estimate, reorder recommendation, overstock, and dead-stock indicators are explainable and follow low-data/fallback rules.
- [ ] Expiry exposure is batch-aware (using store timezone) and clearly labelled as estimated.
- [ ] Unit-based quantity precision is enforced (integers for discrete units; up to 3 decimals for measured units; invalid precision rejected).
- [ ] Dashboard figures match database data (valuation from `inventory_batches.unit_cost`).

### Gate B: Security
- [ ] RLS enabled on all tenant-owned tables (`stock_movements` append-only for ordinary users).
- [ ] Server-side role checks (`owner` vs `inventory_manager`) on all privileged actions.
- [ ] `stockmind_active_store_id` HTTP-only cookie validated against membership on every request.
- [ ] PostgreSQL functions prefer `SECURITY INVOKER`; any `SECURITY DEFINER` function verifies `auth.uid()`, membership, role, safe `search_path`, and restricted `EXECUTE`.
- [ ] Cross-tenant access tests pass.
- [ ] Client-supplied tenant/role/price fields are not trusted.
- [ ] Secrets are not committed or exposed to browser.
- [ ] Inputs validated on server.
- [ ] Stock mutations (sales, PO receipts, adjustments, waste) are transaction-safe and idempotent.
- [ ] Errors do not expose sensitive internals.

### Gate C: Code quality and efficiency
- [ ] TypeScript strict check passes.
- [ ] ESLint passes.
- [ ] No broken routes or dead controls.
- [ ] Business logic is separated from UI.
- [ ] Lists are paginated.
- [ ] Query patterns have appropriate indexes.
- [ ] No obvious N+1 query patterns.
- [ ] Production build succeeds.

### Gate D: Testing
- [ ] Forecasting unit tests pass.
- [ ] Reorder unit tests pass.
- [ ] Expiry unit tests pass.
- [ ] Sales integration tests pass.
- [ ] Purchase receipt integration tests pass.
- [ ] Authorization and tenant isolation tests pass.
- [ ] Playwright core journey passes.
- [ ] Failure paths and edge cases are tested.
- [ ] Test results are recorded truthfully.

### Gate E: Accessibility
- [ ] Semantic landmarks and headings.
- [ ] All controls have accessible names.
- [ ] Keyboard-only navigation works for core journeys.
- [ ] Focus is visible.
- [ ] Form errors are announced/associated.
- [ ] Contrast is checked.
- [ ] Status is not communicated by color alone.
- [ ] Charts have text equivalents.
- [ ] Mobile layout is usable.
- [ ] Automated accessibility scan completed.

### Gate F: Submission
- [ ] Public repository.
- [ ] Exactly one branch.
- [ ] Repository size below 10 MB.
- [ ] README includes problem, vertical, solution, approach, stack, assumptions, setup, tests, and deployment.
- [ ] Public live URL works in a fresh browser session.
- [ ] Production database and auth work.
- [ ] Demo data is labelled synthetic.
- [ ] No critical known defects.

## 2. Evaluation mapping

| Evaluation dimension | Evidence |
|---|---|
| Code Quality | Typecheck, lint, modularity, readable code, no dead code |
| Security | RLS, server authorization, tenant isolation tests, secret handling |
| Efficiency | Pagination, indexes, bounded queries, aggregation strategy |
| Testing | Unit, integration, E2E, negative and edge-case tests |
| Accessibility | Semantic HTML, keyboard tests, contrast, labels, axe results |
| Problem Statement Alignment | Direct traceability to stockouts, overstocking, expiry, poor visibility |
| Overall score | Working deployed product, reliability, clear demo, documentation |

The exact score weighting and AI evaluator implementation are not known. These criteria are evidence to improve quality, not a guarantee of any numeric result.

## 3. Demo data acceptance
- [ ] Data is synthetic and identified as such.
- [ ] Dataset includes healthy products.
- [ ] Dataset includes low-stock products.
- [ ] Dataset includes near-expiry batches.
- [ ] Dataset includes overstock examples.
- [ ] Dataset includes different supplier lead times.
- [ ] Dataset includes enough dated sales history for the displayed forecast window.
- [ ] Dashboard values are calculated from seeded records.

## 4. Final smoke test
Using the deployed public URL:
1. Sign in using the documented demo path.
2. Open inventory.
3. Record a sale.
4. Confirm stock quantity changes.
5. Open recommendation and inspect its inputs.
6. Create a draft purchase order.
7. Receive stock.
8. Confirm updated inventory and movement history.
9. Open expiry insights.
10. Sign out and verify private routes are protected.

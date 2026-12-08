# StockMind AI — Master Test Strategy

**Purpose:** Define the comprehensive testing layers, methodologies, negative/boundary cases, and non-negotiable workflows required to validate StockMind AI before submission.

> **Status:** Planning phase only. No tests have been written or executed yet. Test results must only be recorded after actual execution against the final code.

---

## 1. Testing Pyramid & Tooling

| Test Layer | Tooling | Execution Scope | Primary Target |
|---|---|---|---|
| **Static Analysis** | TypeScript (`tsc --noEmit`), ESLint | Pre-commit & CI / Phase gate | Type safety, dead code, lint rules |
| **Unit Tests** | Vitest | `tests/unit/` | Pure domain logic (`domain/*`), Zod schemas (`lib/validation/*`), formatting helpers |
| **Integration Tests** | Vitest + Supabase/PostgreSQL | `tests/integration/` | Transactional RPCs, RLS tenant isolation, RBAC, API route handlers, SQL aggregations |
| **End-to-End & A11y** | Playwright + `@axe-core/playwright` | `tests/e2e/` | Browser journeys, keyboard nav, WCAG 2.2 AA scans, deployed smoke test |
| **Manual Verification** | Browser DevTools, Keyboard, Incognito | Phase 8 & Phase 9 | 200% zoom, mobile 375px layout, contrast, production smoke test |

---

## 2. Detailed Layer Strategies

### 2.1 Unit Testing (`tests/unit/`)
Test all pure business logic independently of Next.js and Supabase:
- **Forecasting (`domain/forecasting/`):**
  - Weighted daily demand formula: `0.50 * D7 + 0.30 * D14 + 0.20 * D30` in `stores.timezone`.
  - Exclusion of cancelled/non-completed sales.
  - Renormalized weights when only partial complete windows exist (`low_data`), observed daily average for `1–6` complete days (`low_data`), and `insufficient_data` with manual threshold fallback when `0` valid days exist.
- **Replenishment (`domain/replenishment/`):**
  - `reorder_point = forecast_daily * supplier_lead_time_days + safety_stock`.
  - `inventory_position = sellable_on_hand + eligible_incoming_quantity` (no reservations; excluding `draft`, `cancelled`, and overdue `expected_delivery_date < store_local_today` POs).
  - `target_stock = forecast_daily * (lead_time_days + review_period_days) + safety_stock`.
  - `suggested_order_qty = max(0, ceil(target_stock - inventory_position))`.
  - Overstock (`days_of_supply > 45` OR `sellable_on_hand > 2 * target_stock`) and separate dead-stock (`0` sales in last 30 complete days with remaining stock) rules.
- **Expiry & FEFO Exposure (`domain/expiry/`):**
  - `days_to_expiry` calculation in `stores.timezone`.
  - Sequential FEFO allocation of expected demand across multiple batches of the same product without double-counting demand.
  - `potential_excess_qty` and `potential_exposure = potential_excess_qty * batch_unit_cost` (preserving historical batch costs).
  - `expiry_date == store_local_today` sellable with urgent warning; `expiry_date < store_local_today` excluded from `sellable_on_hand`.
- **Validation (`lib/validation/`):**
  - Zod schema acceptance and rejection for products, batches, suppliers, sales, purchase orders, stock adjustments, waste records, and AI questions.
  - Unit-based quantity precision: discrete units (`piece`, `bottle`, `pack`, `carton`) reject decimals; measured units (`kg`, `g`, `L`, `ml`) allow up to 3 decimal places and reject >3 decimals without rounding.

### 2.2 Integration Testing (`tests/integration/`)
Test server boundaries, database constraints, RPC transactions, and RLS against a real PostgreSQL/Supabase instance:
- **Transactional Sales (`record_sale`):**
  - Atomic creation of `sales`, `sale_items`, `sale_item_allocations`, batch `quantity_on_hand` decrements, and `stock_movements`.
  - FEFO ordering verification: earliest non-expired batch is consumed first, rolling over to the next batch seamlessly.
  - Multi-item rollback: if item #2 lacks stock, item #1 is **not** deducted and no sale/movement rows commit.
  - Price integrity: server computes `unit_price` from persisted `products.selling_price`, ignoring client-tampered prices.
- **Transactional Purchase Receipt (`receive_purchase_order`):**
  - Atomic creation of `inventory_batches`, `stock_movements`, `purchase_order_items.quantity_received` updates, and PO status transitions (`ordered -> partially_received -> received`).
- **Ledger Reconciliation:**
  - For every product in a store, `SUM(stock_movements.quantity_delta)` equals `SUM(inventory_batches.quantity_on_hand)` across opening stock, sales, receipts, adjustments, and waste.
- **Dashboard Aggregation Reconciliation:**
  - Dashboard KPI totals (inventory valuation, low-stock count, stockout-risk count, expiry-risk value) match direct fixture calculations.

### 2.3 End-to-End Testing (`tests/e2e/`)
Playwright journeys exercising the live Next.js UI + backend:
1. **Authentication & Route Protection:** Unauthenticated redirect from `/dashboard` to `/login`; sign-in; sign-out clears session and blocks subsequent private navigation.
2. **Core Retail Lifecycle:** Create supplier & product -> add opening stock batch -> verify inventory list -> record sale -> verify deducted stock & movement ledger -> inspect reorder insight & explanation -> create draft PO -> mark ordered -> receive stock -> verify updated inventory, PO status (`received`), and movement history.
3. **Expiry & Waste Flow:** Inspect expiring batch in Insights -> record actual waste -> verify batch deduction and separate `waste_records` entry.
4. **Search, Filter & Pagination:** Search product by SKU/name, filter by category/status, paginate results.
5. **UI States:** Verify loading skeletons, empty state CTA, inline form validation errors, and insufficient-stock error alert (not toast-only).

### 2.4 Security Testing
- **Unauthenticated Access:** Direct HTTP requests without session cookies to all `/api/*` and private App Router paths return `401` or redirect to `/login`.
- **Cross-Tenant Isolation (Mandatory Two-Store Test):**
  - Provision **User A (Store A)** and **User B (Store B)**.
  - Verify User A receives `403`/`404` or empty RLS results when attempting to read, update, or delete Store B's products, batches, suppliers, sales, POs, or recommendations via API routes **and** direct Supabase client calls.
  - Verify User A cannot pass `storeId: Store_B_ID` in any request payload or URL parameter to inject data into Store B.
  - Verify `inventory_batches`, `sale_items`, and `purchase_order_items` cannot reference a `product_id` or `supplier_id` belonging to a different store.
- **RBAC Enforcement:**
  - Verify `inventory_manager` cannot access or invoke `owner`-only endpoints (e.g., store settings, member role management, destructive deletes/overrides).
- **SQL Injection & Input Sanitization:**
  - Submit SQL metacharacters (`' OR 1=1 --`, `; DROP TABLE`) in search queries, SKU fields, and AI prompts; confirm parameterized queries/Zod prevent injection and never leak SQL error strings.
- **Secret & AI Safety:**
  - Verify `SUPABASE_SERVICE_ROLE_KEY` and `GEMINI_API_KEY` do not appear anywhere in `.next/static/` client bundles.
  - Verify `POST /api/ai/insights` passes only Store A's authorized summary, cannot execute mutations, and degrades gracefully when `GEMINI_API_KEY` is missing or mocked to fail.

### 2.5 Performance Testing
- Verify pagination enforces bounded `pageSize` (e.g., max 50 or 100) on all list APIs.
- Verify database migrations include indexes for all high-frequency `(store_id, ...)` filter and sort paths.
- Measure query count per dashboard load (no per-product N+1 HTTP/SQL calls).
- Record `next build` bundle metrics and measured API latency on the 40+ product / 60-day seeded dataset (report only measured numbers).

### 2.6 Accessibility Testing
- Run `@axe-core/playwright` on all primary pages (`/login`, `/dashboard`, `/inventory`, `/sales`, `/purchases`, `/suppliers`, `/insights`, `/settings`) targeting **0 critical/serious WCAG 2.2 AA violations**.
- Verify keyboard-only operation (`Tab`, `Enter`, `Space`, `Escape`) for navigation sidebar, search/filters, modals/drawers, sales form, and PO receive form.
- Verify every input has a programmatic label and `aria-invalid` / `aria-describedby` error linking.
- Verify status indicators pair icon + text with color.
- Verify charts include adjacent text summaries or accessible data tables.
- Verify 200% zoom and 375px mobile viewport produce zero horizontal page overflow.

### 2.7 Regression Testing
- Every phase closes with a mandatory regression run:
  1. `tsc --noEmit`
  2. `eslint`
  3. `vitest run` (all unit + integration tests)
  4. `playwright test` (critical E2E + axe suite at QA phase and before deployment)
- Any defect found in a later phase requires a new regression test before closing the fix.

### 2.8 Negative Testing
- Reject product creation with negative `unit_cost`, negative `selling_price`, or duplicate `(store_id, sku)`.
- Reject sale with `quantity <= 0`, non-numeric quantity, or `quantity > sellable_stock`.
- Reject duplicate sale submission using identical `idempotency_key` (must not deduct stock twice).
- Reject duplicate purchase receipt submission using identical `idempotency_key`.
- Reject PO transitions from `cancelled` or `received`, and reject `quantity_received > (quantity_ordered - already_received)`.
- Reject stock adjustments that would push a batch `quantity_on_hand < 0` or lack a `reason`.
- Verify UI handles simulated `500` server errors and AI provider timeouts cleanly without crashing or faking success.

### 2.9 Boundary Testing
- **Forecasting & History:** 0 days of sales history; 1 day of sales; 6 days (just under 7-day threshold); 7 days exact; 14 days; 30 days; 60+ days; 0 total units sold across 30 days.
- **Lead Time & Safety Stock:** `lead_time_days = 0`; `safety_stock = 0`; `inventory_position == reorder_point` (exact threshold); `target_stock == inventory_position` (`suggested_order_qty = 0`).
- **Expiry Dates:** `expiry_date = yesterday` (expired, non-sellable); `expiry_date = today` (boundary rule explicitly tested); `expiry_date = tomorrow`; `expiry_date = null` (non-perishable batch); multi-batch partial consumption spanning 2+ batches.
- **Numeric Precision & Quantities:** Exact depletion of batch to `0.000`; `numeric(12,3)` fractional inputs (e.g., `0.250 kg`) vs integer rules; empty search query; page beyond total pages.

---

## 3. Critical Workflows That Must Never Fail

The following workflows are **non-negotiable release blockers**. If any test covering these fails, submission is blocked until fixed:

1. **Authentication & Store Isolation:** No unauthenticated access; zero cross-store data reads or writes between Store A and Store B.
2. **Role Enforcement:** `inventory_manager` cannot perform `owner`-only administrative or store-membership actions.
3. **Atomic Sale & FEFO Deduction:** A sale deducts earliest-expiry sellable batches once, creates a sale + allocations + movement ledger rows atomically, and rolls back completely on insufficient stock or failure.
4. **Duplicate Submission Protection:** Repeated clicks or network retries with the same `idempotency_key` never double-deduct stock on sales or double-receive stock on purchase orders.
5. **Purchase Order Lifecycle & Safe Receipt:** Draft/cancelled POs never count as incoming stock; receiving updates batch quantities, movement ledger, and PO status atomically without over-receiving.
6. **Ledger Reconciliation:** Inventory batch quantities always reconcile mathematically with `stock_movements`.
7. **Transparent Intelligence Calculations:** Demand estimates, reorder points, suggested quantities, and batch expiry exposure never crash on zero/sparse history, never double-count demand across batches, and match pure-function test fixtures.
8. **Production Deployment Health:** The live Vercel + Supabase deployment supports sign-in, database reads/writes, and the core sale-to-reorder-to-receipt loop in a fresh incognito browser.

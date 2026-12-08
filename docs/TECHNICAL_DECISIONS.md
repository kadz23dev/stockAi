# StockMind AI — Finalized Technical Decisions (ADR Summary)

**Status:** Authoritative for MVP Implementation (Prompt 01B)  
**Scope:** Resolves all architectural, domain, security, and specification ambiguities identified during the documentation audit.

---

## TD-01: API & Rendering Architecture
- **Decision:** Use **Next.js JSON Route Handlers** (`app/api/**`) for all mutations and API operations, **React Server Components** for initial page data reads, **shared domain services** (`domain/**`, `lib/services/**`) for business logic, and **Zod** for server-side request validation.
- **Reasoning:** Unifies browser mutations and automated API/integration tests under one explicit HTTP trust boundary with consistent JSON envelopes (`{ data, meta }` / `{ error: { code, message } }`).
- **Requirement:** Every mutation Route Handler must enforce server-side authentication, store membership, and role authorization.

## TD-02: Active Store Context
- **Decision:** Store the active store selection in an HTTP-only cookie named `stockmind_active_store_id` (`HttpOnly`, `Secure` in production, `SameSite=Lax`, `Path=/`).
- **Reasoning:** Supports multi-store membership cleanly without polluting every URL or relying on client-managed localStorage.
- **Requirement:** Validate `stockmind_active_store_id` against `store_members` for `auth.uid()` on every request. Never trust the cookie value as authorization; reject invalid or unauthorized store selections with `403`/`404`.

## TD-03: Batch Expiry Policy & Timezone Basis
- **Decision:**
  - `expiry_date == store_local_today`: **sellable**, but must trigger an **urgent expiry warning**.
  - `expiry_date < store_local_today`: **expired** and **cannot be sold** or counted in `sellable_on_hand`.
  - `expiry_date IS NULL`: non-perishable / not automatically treated as expired.
  - All expiry and daily-window (`D7`/`D14`/`D30`) date calculations use `stores.timezone`.
- **Reasoning:** Prevents accidental sale of expired stock while allowing same-day clearance of items expiring today, and avoids UTC midnight off-by-one bugs.

## TD-04: Forecasting & Low-Data Policy
- **Decision:**
  - Baseline formula: `forecast_daily = 0.50 * D7 + 0.30 * D14 + 0.20 * D30`, including only windows with complete historical sales data.
  - **Partial windows (e.g., 7–29 complete days):** Use available windows, renormalize weights to sum to `1.0`, mark forecast as `low_data`, and display the exact history window used.
  - **< 7 complete days (1–6 days):** Calculate observed daily average over complete available days, label clearly as a `low_data` estimate, and do not claim statistical confidence.
  - **0 valid historical days:** Do not fabricate demand; display `insufficient_data`; use configured manual stock thresholds (`safety_stock`) only for basic low-stock alerts.
- **Reasoning:** Ensures mathematical transparency and prevents misleading predictions when store history is sparse.

## TD-05: Overstock & Dead Stock Policy
- **Decision:**
  - Flag **potential overstock** when: `days_of_supply > 45` **OR** `sellable_on_hand > 2 * target_stock`.
  - Flag **potential dead stock** separately when a product has `sellable_on_hand > 0` and **0 completed sales in the last 30 complete days**.
  - Always display the exact triggering rule in the UI.
- **Reasoning:** Provides deterministic, configurable MVP thresholds without black-box heuristics.

## TD-06: Quantity Precision by Unit Category
- **Decision:** Support two unit categories enforced at both Zod (server) and PostgreSQL (check/trigger) boundaries:
  - **Discrete units** (`piece`, `bottle`, `pack`, `carton`): **integer** quantities only (`qty % 1 === 0`).
  - **Measured units** (`kg`, `g`, `L`, `ml`): up to **3 decimal places** (`numeric(12,3)`).
  - Invalid precision (e.g., `1.5 bottle` or `0.1234 kg`) must be **rejected**, never silently rounded.
- **Reasoning:** Prevents fractional bottle/pack errors while supporting bulk/weighed grocery items accurately.

## TD-07: Roles & Authorization Matrix
- **Decision:** Two store-scoped roles (`owner` and `inventory_manager`):
  - **`owner`:** Full store access—store settings, memberships & roles, products & categories, suppliers, inventory/batches/adjustments/waste, sales, purchasing, analytics & reports.
  - **`inventory_manager`:** View dashboard/inventory, manage permitted products & batches, record sales, perform authorized stock adjustments & waste, manage suppliers & purchase orders, view operational analytics. **Cannot** manage store membership, roles, or owner-only store settings.
- **Reasoning:** Matches small grocery store delegation without over-engineering a custom RBAC matrix. Enforced via server guards and RLS.

## TD-08: Cost Accounting Rules
- **Decision:**
  - `inventory_batches.unit_cost` is the source of truth for actual **Inventory Valuation** (`SUM(quantity_on_hand * batch_unit_cost)`).
  - `products.unit_cost` is the default purchase-cost estimate for reorder recommendations.
  - Receiving new stock saves the actual received `unit_cost` on the new batch and **never overwrites** historical batch costs.
  - Missing batch cost data triggers a data-quality warning rather than fabricated valuation.
- **Reasoning:** Preserves accurate FIFO/FEFO cost history across supplier price changes.

## TD-09: Reservations & Eligible Incoming Purchase Orders
- **Decision:**
  - **Reservations are OUT OF SCOPE** for the MVP. Do not subtract `reserved_quantity` in `inventory_position` (`inventory_position = sellable_on_hand + eligible_incoming_quantity`).
  - Eligible incoming stock includes only `ordered` and `partially_received` POs (`quantity_ordered - quantity_received`).
  - `draft` and `cancelled` POs do not count.
  - **Overdue POs** (`expected_delivery_date < store_local_today`) must be flagged as overdue and **excluded** from reliable expected incoming stock until reviewed.
- **Reasoning:** Eliminates dead `reserved_quantity` math and prevents stale/unarrived POs from hiding urgent stockout risks.

## TD-10: Transaction Idempotency & Ledger Integrity
- **Decision:**
  - Enforce store-scoped unique `idempotency_key` protection on **Sales**, **Purchase Order Receipts** (via `purchase_order_receipts`), **Stock Adjustments**, and **Waste Recording**.
  - Every stock-changing operation runs atomically in PostgreSQL with row-level locking (`FOR UPDATE` on batches), prevents negative stock (`quantity_on_hand >= 0`), and appends immutable rows to `stock_movements`.
  - `stock_movements` is **append-only** for ordinary users (no `UPDATE` or `DELETE` RLS policies).
- **Reasoning:** Guarantees double-clicks, retries, or concurrent requests cannot corrupt inventory totals.

## TD-11: Feature Scope & Navigation Honesty
- **Decision:**
  - **P0:** Auth & authorization, Product/category management, Suppliers, Batch inventory, Sales, Stock movement ledger, Purchase orders & receiving, Forecasting, Reorder recommendations, Expiry intelligence, Overstock intelligence, Dashboard, Tests & deployment.
  - **P1:** AI copilot, CSV reports, Advanced analytics.
  - **P2:** Store invitations, Advanced supplier metrics, Additional integrations.
  - **Navigation Rule:** Never render navigation links (such as `Reports`) for unimplemented features.
- **Reasoning:** Protects P0 quality, security, and test coverage while keeping the UI honest.

## TD-12: PostgreSQL Function Security
- **Decision:** Prefer `SECURITY INVOKER` for database functions. Where `SECURITY DEFINER` is genuinely required (e.g., multi-table atomic RPCs or store creation), functions must:
  1. Explicitly verify `auth.uid()` is non-null.
  2. Explicitly verify `store_members` membership and required role (`owner` or `inventory_manager`).
  3. Set `SET search_path = public` (or `pg_catalog, public`).
  4. `REVOKE ALL ON FUNCTION ... FROM PUBLIC, anon;` and `GRANT EXECUTE ... TO authenticated;`.
  5. Be covered by real authenticated-user integration tests.
- **Reasoning:** Prevents privilege escalation and search_path hijacking inside `SECURITY DEFINER` RPCs.

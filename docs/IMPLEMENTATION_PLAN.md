# StockMind AI — Implementation Roadmap

**Purpose:** Define the sequential, gated engineering phases to deliver StockMind AI from a greenfield documentation pack to a verified, deployed hackathon submission.

> **Note on Phase Numbering:** This roadmap uses **Phases 0–9** aligned with `docs/PLAN.md` (separating QA in Phase 8 and Deployment/Submission in Phase 9). Note that `StockMind_AI_Execution_Plan.pdf` merges QA and Deployment into a single Phase 8; both documents cover the exact same scope and exit gates.

---

## Phase 0 — Repository, Toolchain & Specification Lock

- **Objective:** Establish a compliant single-branch Git repository, lock unresolved technical decisions, and verify a clean Next.js + TypeScript + Tailwind + test-runner baseline.
- **Tasks:**
  1. Confirm alignment with [TECHNICAL_DECISIONS.md](file:///e:/Downloads/StockMind_AI_Documentation_Pack/stockmind-ai/docs/TECHNICAL_DECISIONS.md) (JSON Route Handlers for mutations, Server Components for reads, `stockmind_active_store_id` cookie, expiry/low-data/overstock rules, unit quantity precision, cost accounting, idempotency, `SECURITY INVOKER`/`DEFINER` standards).
  2. Initialize Git inside `stockmind-ai/` with exactly one branch (`main`), configure `.gitignore`, and verify `.env.example` safety.
  3. Scaffold Next.js App Router (TypeScript strict mode), Tailwind CSS, accessible UI primitives (shadcn/ui), Zod, Recharts, Vitest, Playwright, and `@axe-core/playwright`.
  4. Create health-safe placeholder shell and confirm zero dead links.
- **Dependencies:** None (starting phase).
- **Files / Modules Affected:** `package.json`, `tsconfig.json`, `next.config.*`, `.gitignore`, `.env.example`, `vitest.config.*`, `playwright.config.*`, `app/layout.tsx`, `app/globals.css`.
- **Security Considerations:** Verify `.env.local` is gitignored; never commit real keys; verify repository stays well below 10 MB.
- **Tests Required:** Clean `npm run typecheck`, `npm run lint`, `npm run build`, and 1 smoke unit test in Vitest.
- **Completion Criteria:** App compiles, lints, builds, and starts locally; `git branch --list` shows only `main`; zero secrets tracked.
- **Evidence to Generate:** Clean `tsc`, `lint`, `build` output logs; `git status` and `git branch --list` output.

---

## Phase 1 — Database Schema, RLS Policies & Domain Contracts

- **Objective:** Implement the relational PostgreSQL schema via versioned migrations, enforce tenant isolation at the database layer, and establish shared TypeScript/Zod contracts.
- **Tasks:**
  1. Author Supabase SQL migrations for `stores`, `profiles`, `store_members`, `categories`, `suppliers`, `products`, `inventory_batches`, `sales`, `sale_items`, `sale_item_allocations`, `purchase_orders`, `purchase_order_items`, `purchase_order_receipts`, `stock_movements`, `waste_records`, and `recommendations` (`store_invitations` deferred to P2).
  2. Add composite foreign keys / triggers ensuring child records cannot reference entities in another `store_id`, and enforce unit-category quantity precision (`piece`/`bottle`/`pack`/`carton` integer; `kg`/`g`/`L`/`ml` max 3 decimals).
  3. Add store-scoped unique `idempotency_key` constraints for `sales`, `purchase_order_receipts`, `stock_movements` (adjustments), and `waste_records`.
  4. Enable RLS on every store-owned table, keeping `stock_movements` append-only (no `UPDATE`/`DELETE` policies for ordinary users).
  5. Define `lib/validation/` Zod schemas (rejecting invalid precision rather than rounding) and `domain/types.ts` strict domain interfaces.
- **Dependencies:** Phase 0.
- **Files / Modules Affected:** `supabase/migrations/*.sql`, `lib/validation/*.ts`, `domain/types.ts`, `lib/supabase/types.ts`.
- **Security Considerations:** RLS must use `auth.uid()` membership lookups via `store_members`, never trust JWT claims or client parameters for tenant access, and block `store_id` updates across tenants.
- **Tests Required:** Migration applies cleanly to a fresh PostgreSQL/Supabase instance; Zod validation unit tests (valid, invalid, boundary values).
- **Completion Criteria:** All migrations apply without error; every store-owned table has RLS enabled and indexed `(store_id, ...)` columns.
- **Evidence to Generate:** Migration SQL files, schema verification log, Zod unit test results.

---

## Phase 2 — Authentication, Store Context & Tenant Security

- **Objective:** Implement Supabase Auth, protected routes, store creation/onboarding, server-side membership/role resolution, and automated cross-tenant isolation tests.
- **Tasks:**
  1. Configure Supabase SSR browser and server clients (`lib/supabase/client.ts`, `lib/supabase/server.ts`) and session refresh middleware.
  2. Build sign-up, sign-in, sign-out, and initial store creation / selection flows (`app/(auth)/`, `/api/stores`, `/api/stores/active`).
  3. Implement `lib/auth/context.ts` to read `stockmind_active_store_id` HTTP-only cookie (`Secure` in production, `SameSite=Lax`, `Path=/`), validate membership against `store_members` for `auth.uid()` on every request, and resolve `role` (`owner` | `inventory_manager`).
  4. Implement role-guard utilities (`requireStoreMember`, `requireOwner`) and standard safe API error responses (`401`, `403`, `404`, `400`, `409`).
- **Dependencies:** Phase 1.
- **Files / Modules Affected:** `middleware.ts`, `lib/supabase/*`, `lib/auth/*`, `app/(auth)/*`, `app/api/stores/*`, `components/layout/`.
- **Security Considerations:** Never use `SUPABASE_SERVICE_ROLE_KEY` in standard user paths; never trust client-supplied `store_id` or `role`; prevent session leakage in logs.
- **Tests Required:** Integration tests with two distinct authenticated users (Store A Owner/Manager vs Store B Owner) verifying cross-store read/write denial and role restrictions; E2E auth redirect test.
- **Completion Criteria:** Unauthenticated requests are blocked; Store A user cannot read or mutate Store B records via UI, API, or direct Supabase queries.
- **Evidence to Generate:** Passing auth/RBAC/cross-tenant isolation integration test output.

---

## Phase 3 — Inventory Foundation (Products, Suppliers, Batches, Ledger)

- **Objective:** Build store-scoped management for categories, suppliers, products, inventory batches, opening stock, manual adjustments/waste, and the immutable stock movement ledger.
- **Tasks:**
  1. Implement services and API endpoints for categories, suppliers, and products (create, update, archive/deactivate, paginated search/filter).
  2. Implement opening stock & batch management (`inventory_batches` with `batch_code`, `expiry_date`, `unit_cost`, `quantity_on_hand`).
  3. Implement transaction-safe RPCs for `create_opening_stock`, `record_stock_adjustment`, and `record_waste` so every stock change writes to `stock_movements`.
  4. Build accessible UI screens for Inventory List, Product Detail (batches + movement history + sales history), and Suppliers, including loading, empty, validation, and error states.
- **Dependencies:** Phase 2.
- **Files / Modules Affected:** `lib/services/inventory.ts`, `lib/services/suppliers.ts`, `app/api/products/*`, `app/api/suppliers/*`, `app/api/batches/*`, `app/(dashboard)/inventory/*`, `app/(dashboard)/suppliers/*`, `supabase/migrations/*_inventory_rpcs.sql`.
- **Security Considerations:** Enforce store-scoping on all queries; enforce negative-stock prevention at DB constraint (`quantity_on_hand >= 0`) and RPC levels; restrict product/supplier mutations to authorized roles.
- **Tests Required:** Product/supplier CRUD integration tests, duplicate SKU rejection, negative-cost/negative-stock rejection, ledger-to-batch reconciliation test.
- **Completion Criteria:** All inventory changes persist accurately, are paginated, and reconcile 1:1 with `stock_movements`.
- **Evidence to Generate:** Passing Phase 3 integration test output and `tsc`/`lint` checks.

---

## Phase 4 — Sales Recording (FEFO) & Procurement Workflows

- **Objective:** Deliver atomic sales recording with FEFO batch allocation and idempotency, plus complete purchase order lifecycle and safe partial/full receiving.
- **Tasks:**
  1. Implement PostgreSQL transactional RPC `record_sale` that locks eligible non-expired batches (`FOR UPDATE`), verifies total sellable stock, allocates FEFO, inserts `sales`, `sale_items`, `sale_item_allocations`, decrements batches, writes `stock_movements`, and enforces `idempotency_key`.
  2. Build Sales Entry UI with live available stock display, confirmation step, inline insufficient-stock error handling, and sales history view.
  3. Implement Purchase Orders service & APIs (`draft`, `ordered`, `partially_received`, `received`, `cancelled`) with strict state transition validation.
  4. Implement PostgreSQL transactional RPC `receive_purchase_order` with idempotency, remaining-quantity validation, batch creation/update, movement logging, and PO status transition.
  5. Build Purchase Orders UI (list, create, detail, receive flow).
- **Dependencies:** Phase 3.
- **Files / Modules Affected:** `supabase/migrations/*_sales_po_rpcs.sql`, `lib/services/sales.ts`, `lib/services/purchases.ts`, `app/api/sales/*`, `app/api/purchase-orders/*`, `app/(dashboard)/sales/*`, `app/(dashboard)/purchases/*`.
- **Security Considerations:** Recompute sale totals server-side from `products.selling_price`; reject client-supplied prices; prevent race conditions with row-level locks (`FOR UPDATE`); prevent double-submit via idempotency keys.
- **Tests Required:** Integration tests for FEFO ordering, multi-item atomic rollback on insufficient stock, duplicate `idempotency_key` handling, PO invalid status transitions, partial receipt, and over-receipt rejection.
- **Completion Criteria:** Core business loop (`Product -> Opening Stock -> Sale -> PO -> Receipt`) runs end-to-end transactionally with zero stock corruption.
- **Evidence to Generate:** Integration test logs for sales and procurement concurrency/failure cases.

---

## Phase 5 — Demand Forecasting, Replenishment & Expiry Intelligence

- **Objective:** Implement the pure-function decision-support engines and connect them to an explainable Insights workflow that generates actionable draft POs.
- **Tasks:**
  1. Implement `domain/forecasting/`: `D7`, `D14`, `D30`, weighted daily demand (`0.50*D7 + 0.30*D14 + 0.20*D30`) using `stores.timezone`, renormalized weights for partial complete windows, `< 7` day low-data observed average, and 0-history `insufficient_data` manual-threshold fallback.
  2. Implement `domain/replenishment/`: reorder point, inventory position (`sellable_on_hand + eligible_incoming_quantity` with no reservations, excluding draft/cancelled/overdue POs), target stock, suggested order quantity (using `products.unit_cost`), stockout risk, overstock (`days_of_supply > 45` or `sellable_on_hand > 2 * target_stock`), and dead-stock (0 sales in 30 complete days) classification.
  3. Implement `domain/expiry/`: store-local `days_to_expiry`, urgent warning for `expiry_date == store_local_today`, exclusion of `expiry_date < store_local_today` from sellable stock, FEFO demand allocation across batches, `potential_excess_qty`, and `potential_exposure` using `inventory_batches.unit_cost` without double-counting demand.
  4. Build `lib/services/recommendations.ts` and `/api/recommendations` + `/insights` UI showing every formula input, data window, and assumption, plus one-click "Create Draft PO" and "Dismiss" actions.
  5. Create repeatable synthetic demo seed script (`scripts/seed-demo.ts` or SQL seed) with 40+ products, 6+ categories, 60+ days sales, varied lead times, and clearly labelled synthetic status.
- **Dependencies:** Phase 4.
- **Files / Modules Affected:** `domain/forecasting/*`, `domain/replenishment/*`, `domain/expiry/*`, `lib/services/recommendations.ts`, `app/api/recommendations/*`, `app/(dashboard)/insights/*`, `scripts/seed-demo.*`.
- **Security Considerations:** Ensure all recommendation queries and draft PO creations are strictly store-scoped; never allow demo seed data to mix with non-demo stores.
- **Tests Required:** Comprehensive Vitest unit suite for normal, sparse, zero-history, zero-demand, expired-batch, and multi-batch expiry scenarios; integration test verifying draft PO creation from recommendation.
- **Completion Criteria:** Pure intelligence functions have full edge-case test coverage; UI explains every alert with exact database inputs.
- **Evidence to Generate:** Vitest unit test report covering forecasting, replenishment, and expiry engines; seeded demo verification log.

---

## Phase 6 — Dashboard, Analytics & Reporting

- **Objective:** Build the store overview dashboard and optional P1 CSV export, reconciled directly with persisted PostgreSQL records.
- **Tasks:**
  1. Implement SQL/server-side analytics service (`lib/analytics/`) computing inventory valuation, low-stock count, stockout-risk count, expiry-risk value, demand trend series, and recent stock movements.
  2. Build Dashboard UI (`app/(dashboard)/dashboard/`) with KPI definitions/tooltips, Recharts demand trend chart + accessible data table summary, prioritized alerts, and recent movements feed.
  3. Implement P1 CSV report export (`app/api/reports/export/route.ts` and Reports/Export UI action) with formula-injection sanitization (`=`, `+`, `-`, `@` prefix escaping) if P0 schedule is healthy.
- **Dependencies:** Phase 5.
- **Files / Modules Affected:** `lib/analytics/*`, `app/api/analytics/*`, `app/(dashboard)/dashboard/*`, `components/dashboard/*`, `app/api/reports/*` (if P1 included).
- **Security Considerations:** Store-scope all aggregations; escape CSV cells to prevent spreadsheet formula injection; gate exports by authorized role.
- **Tests Required:** Integration tests reconciling every dashboard KPI against fixture database state; CSV export accuracy and injection-escaping tests (if implemented).
- **Completion Criteria:** Dashboard loads with accurate database-derived KPIs, accessible charts, and zero dead navigation items.
- **Evidence to Generate:** Dashboard reconciliation integration test results.

---

## Phase 7 — Optional AI Copilot (Strict Advisory Boundary)

- **Objective:** Add an optional, read-only AI business copilot grounded strictly in retrieved store summaries, contingent on all P0 features and tests being stable.
- **Tasks:**
  1. Implement `lib/services/ai.ts` that retrieves a compact, store-authorized summary of inventory/risks/recommendations first, constructs a bounded prompt, and calls Gemini (`GEMINI_API_KEY`) server-side with timeouts.
  2. Enforce output rules: label AI responses clearly, cite provided product names/metrics/date window, state "I don't have enough data" when missing, and prohibit any mutation or order placement.
  3. Build Copilot UI panel inside `/insights` with graceful degradation if `GEMINI_API_KEY` is absent or the provider fails.
- **Dependencies:** Phase 6 (and only if schedule permits; drop before compromising Phase 8/9).
- **Files / Modules Affected:** `lib/services/ai.ts`, `app/api/ai/insights/route.ts`, `components/insights/AiCopilot.tsx`.
- **Security Considerations:** Server-only `GEMINI_API_KEY`; Zod prompt-length limit; basic per-user rate limit; prompt-injection resilience; zero tool/SQL execution privileges for the model.
- **Tests Required:** Integration tests with mocked AI provider verifying store-scoped context retrieval, prompt validation, graceful error handling on provider failure, and absence of DB mutations.
- **Completion Criteria:** AI copilot answers grounded questions accurately, admits missing data, and core app remains 100% functional if AI is disabled.
- **Evidence to Generate:** AI service integration test logs.

---

## Phase 8 — Quality Assurance, Security Audit & Accessibility Verification

- **Objective:** Execute full end-to-end verification across functionality, security, performance, accessibility, and browser responsiveness, fixing all P0 defects.
- **Tasks:**
  1. Run full static checks (`tsc --noEmit`, `eslint`) and production build (`npm run build`).
  2. Run full Vitest unit + integration suite (including fresh migration + 2-store isolation + RBAC).
  3. Run Playwright E2E suite for all critical journeys and `@axe-core/playwright` WCAG 2.2 AA scans.
  4. Perform manual keyboard-only walkthrough, 200% zoom check, 375px mobile viewport check, and contrast check.
  5. Audit built client bundle and Git history for secrets, and verify repository size `< 10 MB`.
- **Dependencies:** Phases 0–7.
- **Files / Modules Affected:** `tests/e2e/*`, `docs/ACCEPTANCE_CRITERIA.md`, `README.md`, bug fixes across affected modules.
- **Security Considerations:** Re-run cross-tenant isolation and secret-leakage checks after final code changes.
- **Tests Required:** Complete regression run of all static, unit, integration, E2E, security, and accessibility checks after the last edit.
- **Completion Criteria:** 0 known P0 defects; 0 critical/serious axe violations; all automated suites pass after final edit.
- **Evidence to Generate:** Complete recorded test run logs (exact pass/fail counts), axe report, build output, and completed `ACCEPTANCE_CRITERIA.md` checklist.

---

## Phase 9 — Production Deployment, Live Smoke Test & Submission

- **Objective:** Deploy StockMind AI to Vercel + production Supabase, verify all core workflows on the public URL in a fresh incognito session, and finalize submission deliverables.
- **Tasks:**
  1. Apply SQL migrations to production Supabase and seed clearly labelled synthetic demo store + demo account.
  2. Configure production environment variables in Vercel (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` if used for admin/seed only, `GEMINI_API_KEY`, `NEXT_PUBLIC_APP_URL`).
  3. Deploy to Vercel and run the 10-step live smoke test (`ACCEPTANCE_CRITERIA.md` §4) in an incognito browser.
  4. Finalize `README.md` with exact verified commands, demo credentials/onboarding, architecture, assumptions, and recorded test results.
  5. Verify GitHub constraints: public repo, single `main` branch, `< 10 MB` size, zero committed secrets, and capture demo screenshots/walkthrough.
- **Dependencies:** Phase 8.
- **Files / Modules Affected:** `README.md`, `supabase/` production state, Vercel project settings, submission artifacts.
- **Security Considerations:** Verify production RLS is active, demo store cannot leak into new user sign-ups, and production error responses expose zero internals.
- **Tests Required:** Live production smoke test (auth, inventory, sale deduction, reorder insight, PO receipt, expiry risk, sign-out protection).
- **Completion Criteria:** Public URL is live and verified; all submission checklist items (`PLAN.md` §6) are satisfied truthfully.
- **Evidence to Generate:** Live Vercel URL, incognito smoke-test verification notes, screenshots, and final `git branch --list` / repo size check.

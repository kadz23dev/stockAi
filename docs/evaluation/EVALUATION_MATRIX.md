# StockMind AI — Evaluation Traceability Matrix

**Purpose:** Map every published Hack2skill evaluation dimension to concrete requirements, planned modules, automated tests, manual verification steps, evidence artifacts, and acceptance gates.

> **Important Disclaimer:** The exact Hack2skill scoring weights, rubric percentages, and internal evaluator checks are **not** published in the project brief and must not be assumed or invented. This matrix is an engineering traceability framework designed to maximize verifiable evidence across all published categories—it does not claim or guarantee any evaluation score. Currently, **no application code has been written and no tests have been executed**.

---

## 1. Code Quality

- **Target Requirements:** `TRD.md` §1–3, §10; `GUIDELINES.md` §1–3, §10; `ACCEPTANCE_CRITERIA.md` Gate C.
- **Features & Planned Code Areas:**
  - Strict TypeScript configuration (`tsconfig.json` with `"strict": true`, zero `any` types).
  - Pure, framework-agnostic domain logic isolated from React UI (`domain/forecasting/`, `domain/replenishment/`, `domain/expiry/`, `domain/inventory/`).
  - Cohesive server-side services (`lib/services/`) and Zod boundary schemas (`lib/validation/`).
  - Consistent error handling and response envelopes (`lib/utils/errors.ts`, `app/api/**`).
  - Clean UI component hierarchy (`components/ui/`, `components/layout/`, `components/dashboard/`, `components/inventory/`, `components/forms/`) with zero dead buttons or placeholder routes.
- **Automated Tests & Checks:**
  - `tsc --noEmit` (zero errors, no `@ts-ignore` / `@ts-expect-error` suppression).
  - `eslint` (zero errors, zero disabled rules used to hide defects).
  - `next build` (clean production build).
  - Unit tests verifying pure domain functions have deterministic outputs.
- **Manual Verification:**
  - Code review of module boundaries (confirm no SQL/fetch/business formulas inside React client components).
  - Audit all navigation links and interactive controls to confirm zero dead routes or non-functional buttons.
  - Verify `README.md` accurately reflects implemented commands and behavior.
- **Evidence Artifacts (To Be Generated):**
  - Clean output logs from `tsc --noEmit`, `eslint`, and `next build`.
  - Modular repository tree and documented architecture alignment.
- **Acceptance Conditions:**
  - TypeScript strict check passes with 0 errors.
  - Lint passes with 0 errors.
  - Zero `TODO`s in P0 workflows and zero unimplemented controls.

---

## 2. Security

- **Target Requirements:** `PRD.md` §4, §8, §10; `TRD.md` §2, §4, §6–7; `ARCHITECTURE.md` §3–5, §7; `DATABASE_SCHEMA.md` §4–5; `GUIDELINES.md` §5–6; `ACCEPTANCE_CRITERIA.md` Gate B.
- **Features & Planned Code Areas:**
  - Supabase Auth session verification on every private page and JSON Route Handler (`lib/auth/`, Next.js middleware/layout guards).
  - Server-side `stockmind_active_store_id` HTTP-only cookie validation against `store_members` on every request (`owner` vs `inventory_manager`), never trusting cookies or client-supplied `store_id`, `user_id`, `role`, or `unit_price`.
  - PostgreSQL Row-Level Security (RLS) enabled on all store-owned tables (`stock_movements` append-only for ordinary users) and `SECURITY INVOKER` preference (`SECURITY DEFINER` strictly hardened with `auth.uid()`, membership, role, safe `search_path`, and restricted `EXECUTE`).
  - Cross-store foreign-key integrity and transaction-safe RPCs (`record_sale`, `receive_purchase_order`, `record_stock_adjustment`, `record_waste`).
  - Server-only secret handling (`SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY` never exposed to client bundles or committed to Git).
  - Safe error serialization (no SQL errors, stack traces, or internal tokens returned to browser).
  - AI Copilot read-only guardrails (`lib/services/ai.ts`, `app/api/ai/insights/route.ts`).
- **Automated Tests & Checks:**
  - Unauthenticated access denial tests across all private routes and API endpoints (expect `401`/`302`).
  - Cross-tenant isolation integration tests using two separate authenticated users (Store A vs Store B) across every table and endpoint.
  - RBAC privilege escalation tests (`inventory_manager` attempting `owner`-only actions).
  - Payload tampering tests (sending forged `storeId`, `unitPrice`, `role` in request bodies).
  - Secret scanning (`git log`, `.env.example`, and built `.next/` client bundle grep for secret prefixes).
- **Manual Verification:**
  - Inspect Supabase migration SQL to confirm `ALTER TABLE ... ENABLE ROW LEVEL SECURITY` and strict `WITH CHECK` policies on every tenant-owned table.
  - Inspect Vercel environment variable configuration (server-only vs `NEXT_PUBLIC_`).
  - Verify AI copilot rejects/ignores prompt injection attempts to alter stock or leak other stores' data.
- **Evidence Artifacts (To Be Generated):**
  - Integration test report showing cross-tenant and RBAC failure-path passes.
  - SQL migration files with RLS policies and constraints.
  - `git status` and `.gitignore` verification output.
- **Acceptance Conditions:**
  - User A cannot read, insert, update, or delete User B's store records via UI, API, or direct Supabase queries.
  - Zero secrets committed to Git history or bundled in client JS.
  - All stock mutations execute atomically inside database transactions with server-side validation.

---

## 3. Efficiency

- **Target Requirements:** `PRD.md` §8; `TRD.md` §8; `DATABASE_SCHEMA.md` §3; `ACCEPTANCE_CRITERIA.md` Gate C.
- **Features & Planned Code Areas:**
  - Server-side pagination, filtering, and debounced search on Inventory, Sales, Purchase Orders, and Stock Movements (`app/api/**`, `lib/services/`).
  - Targeted PostgreSQL B-tree indexes on `store_id` + status/date/FK columns (`supabase/migrations/`).
  - SQL-level or single-pass server-side aggregations for dashboard KPIs and demand windows (`lib/analytics/`).
  - Bounded AI context summaries (top/relevant items only, capped token/prompt length).
  - Non-blocking loading skeletons per section (`components/ui/`, route `loading.tsx`).
- **Automated Tests & Checks:**
  - Pagination boundary tests (page 1, page N, `pageSize` max limits) verifying bounded result sets.
  - Query count / N+1 verification during integration tests on list and dashboard endpoints.
  - Production build output inspection (`next build` route sizes and server/client bundle split).
- **Manual Verification:**
  - Run `EXPLAIN ANALYZE` (or inspect query plans) against seeded 40+ products / 60+ days sales dataset to verify index usage and absence of slow sequential scans on large tables.
  - Measure page load and API response timings locally and on Vercel deployment (report only measured values).
- **Evidence Artifacts (To Be Generated):**
  - Database migration index definitions.
  - Recorded `next build` bundle/route summary and measured query/API timings.
- **Acceptance Conditions:**
  - All list views are paginated; zero unbounded `SELECT *` queries on growing transaction tables.
  - Dashboard KPIs compute in single/bounded server queries without N+1 loops.
  - Repository size remains strictly under 10 MB.

---

## 4. Testing

- **Target Requirements:** `PRD.md` §5, §10; `TRD.md` §10; `GUIDELINES.md` §7, §10; `PLAN.md` §5; `ACCEPTANCE_CRITERIA.md` Gate D.
- **Features & Planned Code Areas:**
  - Unit tests (`tests/unit/`): forecasting (`D7`/`D14`/`D30`), low-data fallbacks, reorder point, suggested order quantity, FEFO expiry exposure, overstock classification, Zod schemas.
  - Integration tests (`tests/integration/`): transactional sale & FEFO batch deduction, insufficient stock rejection, idempotency duplicate prevention, PO create/receive/partial-receive/invalid-transition, stock movement ledger reconciliation, dashboard KPI reconciliation, RLS & RBAC isolation.
  - End-to-End tests (`tests/e2e/`): Playwright critical retail journeys, failure paths, and deployed smoke tests.
- **Automated Tests & Checks:**
  - Vitest suite (`tests/unit/` + `tests/integration/`).
  - Playwright suite (`tests/e2e/`).
  - Negative and boundary tests across all domain rules (detailed in `docs/evaluation/TEST_STRATEGY.md`).
- **Manual Verification:**
  - Exploratory testing of edge cases, stale-stock concurrency, and network failure UI states.
  - Live incognito browser smoke test on deployed Vercel URL (`ACCEPTANCE_CRITERIA.md` §4).
- **Evidence Artifacts (To Be Generated):**
  - Timestamped Vitest and Playwright test execution logs with exact pass/fail/skip counts (no fabricated results).
  - Deployed URL smoke-test checklist sign-off.
- **Acceptance Conditions:**
  - 100% of critical P0 unit, integration, security, and E2E tests pass after the final code edit.
  - Zero skipped or weakened assertions in critical test suites.

---

## 5. Accessibility

- **Target Requirements:** `PRD.md` §8; `DESIGN.md` §1–2, §6–8; `GUIDELINES.md` §8; `PLAN.md` §5; `ACCEPTANCE_CRITERIA.md` Gate E.
- **Features & Planned Code Areas:**
  - Semantic HTML landmarks (`<header>`, `<nav>`, `<main>`), single `<h1>` per page, sequential heading hierarchy (`components/layout/`).
  - Accessible form controls with explicit `<label>`, `aria-describedby` error messages, and visible focus rings (`components/forms/`, `components/ui/`).
  - Status badges combining text + icon + semantic color (never color alone).
  - Accessible data tables (`<table>`, `<thead>`, `<th scope="col">`) and mobile responsive card/scroll alternatives without page-level horizontal overflow.
  - Recharts visualizations paired with adjacent accessible text summaries or data tables.
  - `prefers-reduced-motion` support in CSS/Tailwind.
- **Automated Tests & Checks:**
  - `@axe-core/playwright` automated WCAG 2.2 AA scans integrated into Playwright tests for every core route (`/login`, `/dashboard`, `/inventory`, `/sales`, `/purchases`, `/suppliers`, `/insights`, `/settings`).
  - Playwright keyboard-focus and form-error association assertions.
- **Manual Verification:**
  - Complete end-to-end keyboard-only walkthrough (`Tab`, `Shift+Tab`, `Enter`, `Space`, `Escape` on dialogs/menus) for Sale and Purchase Receipt flows.
  - Contrast ratio verification for all status tokens (`Success`, `Warning`, `Critical`, `Muted`) against surface backgrounds.
  - Visual & overflow testing at 200% browser zoom and 375px mobile viewport.
- **Evidence Artifacts (To Be Generated):**
  - `@axe-core/playwright` scan reports showing 0 critical/serious violations across core routes.
  - Recorded manual keyboard and zoom/mobile inspection checklist.
- **Acceptance Conditions:**
  - Automated axe checks report 0 critical or serious accessibility violations on core screens.
  - All primary workflows are completable using keyboard only, with clear focus indicators and field-level error announcements.

---

## 6. Problem Statement Alignment

- **Target Requirements:** `README.md`; `PRD.md` §1–3, §6–7; `USER_FLOWS.md`; `ACCEPTANCE_CRITERIA.md` §2–3.
- **Problem-to-Feature Traceability:**

| Real-World Small Grocery Problem | StockMind AI Feature / Module | Primary Code Areas | Verification |
|---|---|---|---|
| **1. Stockouts** (popular items run out before delivery) | Weighted demand forecasting (`D7/D14/D30`), supplier lead-time reorder point, inventory position (`on_hand + eligible_incoming`), stockout-risk alerts, one-click draft PO | `domain/forecasting/`, `domain/replenishment/`, `app/(dashboard)/insights/`, `app/(dashboard)/purchases/` | Unit tests for demand/ROP + E2E sale-to-reorder-to-PO flow |
| **2. Overstocking** (capital tied up in slow/excess stock) | Overstock / slow-moving detection, target stock comparison, capital valuation KPIs | `domain/replenishment/`, `lib/analytics/`, `app/(dashboard)/dashboard/` | Unit tests for overstock thresholds + dashboard reconciliation test |
| **3. Expiry & Waste** (perishable goods expire undetected) | Batch-level expiry tracking, FEFO sale allocation, batch-level FEFO expiry exposure estimation, waste recording separated from estimates | `domain/expiry/`, `supabase/migrations/` (`record_sale` FEFO), `app/(dashboard)/inventory/` | Unit tests for non-double-counting exposure + FEFO integration test |
| **4. Low Decision Visibility** (fragmented spreadsheets, opaque numbers) | Unified dashboard KPIs, auditable stock movement ledger, transparent formula inputs/assumptions on every recommendation, optional grounded AI copilot | `lib/services/analytics.ts`, `app/(dashboard)/dashboard/`, `app/(dashboard)/inventory/[id]/` | Integration reconciliation tests + demo dataset showcase (40+ products, 60+ days sales) |

- **Evidence Artifacts (To Be Generated):**
  - Repeatable synthetic seed script clearly labelled as synthetic demo data (40+ products, 6+ categories, 60+ days sales, varied lead times & expiry states).
  - Screenshots and 3-minute demo script verification showing the continuous workflow: *Setup -> Sale -> Stock Deduction -> Updated Risk/Reorder -> Draft PO -> Receipt -> Updated Ledger & Dashboard*.
- **Acceptance Conditions:**
  - All four grocery store pain points are demonstrably solved by working, connected database-backed features.
  - Every recommendation displays its inputs, formula window, and explicit assumptions (never a black-box number).

---

## 7. Overall Score Readiness

- **Target Requirements:** `PLAN.md` §4, §6; `ACCEPTANCE_CRITERIA.md` Gate F; `README.md` Repository constraints.
- **Readiness Dimensions:**
  - **Repository Hygiene:** Public GitHub repository, single branch (`main`), total size `< 10 MB`, zero `.env` or secret leaks, clean `README.md`.
  - **Live Deployment:** Production Next.js app on Vercel backed by production Supabase PostgreSQL + Auth with applied migrations and clearly labelled synthetic demo access.
  - **End-to-End Reliability:** Zero broken links, zero dead buttons, explicit loading/empty/error/permission-denied states on every screen.
  - **Truthfulness:** Every claim in `README.md` and submission notes strictly matches implemented behavior and actually observed test results.
- **Acceptance Conditions:**
  - All Release Gates A through F in `docs/ACCEPTANCE_CRITERIA.md` are checked off based on verified execution.
  - Production URL smoke test passes in a fresh incognito session.

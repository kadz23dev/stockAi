# StockMind AI — Risk Register

**Purpose:** Identify and prioritize technical, security, data-integrity, time-management, testing, and deployment risks across the StockMind AI build lifecycle.

**Ranking Scale:**
- **Likelihood:** `High` | `Medium` | `Low`
- **Impact:** `Critical` | `High` | `Medium` | `Low`

---

## 1. Security Risks

| ID | Risk | Likelihood | Impact | Mitigation Strategy | Target Phase |
|---|---|---|---|---|---|
| **SEC-01** | **Cross-store tenant data leakage** via missing RLS policy, permissive `USING (true)`, or trusting client-supplied `store_id` | Medium | Critical | Enable RLS on every store-owned table; resolve `store_id` strictly server-side from `auth.uid()` + `store_members`; enforce composite store FKs; run mandatory 2-user/2-store isolation tests | Phase 1, 2, 8 |
| **SEC-02** | **Broken RBAC / privilege escalation** (`inventory_manager` executing `owner`-only settings or membership actions) | Medium | High | Centralize `requireOwner` / `requirePermission` server checks; enforce role checks in RLS policies; write negative RBAC integration tests | Phase 2, 8 |
| **SEC-03** | **Secret exposure** (`SUPABASE_SERVICE_ROLE_KEY` or `GEMINI_API_KEY` leaked in `NEXT_PUBLIC_*`, client components, or Git history) | Low | Critical | Keep secrets strictly server-only; never import server env in client modules; verify `.gitignore`; grep built `.next/static/` and `git log` | Phase 0, 7, 8 |
| **SEC-04** | **Client price/quantity tampering** on sales or purchase orders | Medium | High | Ignore client-supplied prices/totals; look up `selling_price` / `unit_cost` inside server/DB transactions; validate quantities with Zod + DB `CHECK` constraints | Phase 3, 4 |
| **SEC-05** | **AI prompt injection / hallucinated numbers / unauthorized mutations** | Medium | High | Keep AI strictly read-only on retrieved store summaries; prohibit SQL/mutation tool access; label outputs advisory; degrade gracefully if API fails | Phase 7 |
| **SEC-06** | **CSV formula injection** in P1 report exports (`=`, `+`, `-`, `@` payloads in product names/SKUs) | Medium | Medium | Prefix-escape dangerous leading characters when generating CSV cells | Phase 6 |

---

## 2. Data-Integrity Risks

| ID | Risk | Likelihood | Impact | Mitigation Strategy | Target Phase |
|---|---|---|---|---|---|
| **DAT-01** | **Partial / non-atomic stock mutations** leaving `sales` committed without `stock_movements` or batch decrements | High (if done in JS) | Critical | Implement `record_sale`, `receive_purchase_order`, `record_stock_adjustment`, and `record_waste` as single PostgreSQL RPC transactions | Phase 3, 4 |
| **DAT-02** | **Concurrent race condition / overselling** when two sales target the same batch simultaneously | Medium | Critical | Use `SELECT ... FOR UPDATE` row locking on eligible `inventory_batches` inside the `record_sale` RPC + `CHECK (quantity_on_hand >= 0)` | Phase 4 |
| **DAT-03** | **Duplicate submissions (double-deduction or double-receipt)** from double-clicks or network retries | High | High | Require `idempotency_key` on sales, receipts, and adjustments backed by unique `(store_id, idempotency_key)` indexes; disable submit buttons while pending | Phase 1, 4 |
| **DAT-04** | **Cross-store foreign key mismatch** (e.g., Store A product linked to Store B supplier or category) | Medium | High | Add composite unique keys `(store_id, id)` and composite foreign keys or DB triggers validating matching `store_id` | Phase 1 |
| **DAT-05** | **Double-counting expected demand across multiple batches** in expiry exposure calculations | Medium | High | Allocate forecasted demand sequentially across batches in FEFO order in pure `domain/expiry/` logic; cover with multi-batch unit tests | Phase 5 |
| **DAT-06** | **Timezone boundary mismatches** causing `D7/D14/D30` or `expiry_date` off-by-one errors | Medium | Medium | Standardize store-local date calculation using `stores.timezone` consistently across SQL queries and pure TypeScript engines | Phase 0, 5 |

---

## 3. Technical & Architecture Risks

| ID | Risk | Likelihood | Impact | Mitigation Strategy | Target Phase |
|---|---|---|---|---|---|
| **TEC-01** | **Supabase RLS + RPC interaction pitfalls** (`SECURITY DEFINER` bypassing RLS unintentionally, or `SECURITY INVOKER` failing cross-table updates) | Medium | High | Explicitly validate `auth.uid()` and `store_members` role inside `SECURITY DEFINER` RPCs with `SET search_path = public`, and test as real authenticated users | Phase 1, 2 |
| **TEC-02** | **N+1 queries or slow dashboard aggregations** degrading performance as sales history grows | Medium | Medium | Aggregate KPIs and demand windows in SQL / single bounded queries; add composite `(store_id, ...)` indexes; paginate all list views | Phase 1, 6 |
| **TEC-03** | **External AI API quota, latency, or outage** breaking Insights UI | Medium | Medium | Isolate AI behind a server timeout and try/catch; ensure deterministic insights render independently without AI | Phase 7 |
| **TEC-04** | **Ambiguous specs causing rework** | Low (Resolved) | Medium | All open specification decisions locked in [TECHNICAL_DECISIONS.md](file:///e:/Downloads/StockMind_AI_Documentation_Pack/stockmind-ai/docs/TECHNICAL_DECISIONS.md) prior to Phase 0 | Phase 0 |

---

## 4. Testing Risks

| ID | Risk | Likelihood | Impact | Mitigation Strategy | Target Phase |
|---|---|---|---|---|---|
| **TST-01** | **Testing only with `service_role` key**, masking broken RLS policies | Medium | Critical | Run integration & tenant-isolation tests using real authenticated user JWTs (`anon` key + signed-in user session) | Phase 2, 8 |
| **TST-02** | **Deferred testing until the end**, leaving insufficient time to fix P0 bugs or accessibility failures | High | High | Enforce per-phase test exit gates (`tsc`, `lint`, relevant unit/integration tests at every phase) | Phase 0–8 |
| **TST-03** | **Synthetic demo dataset hiding edge cases** (only healthy stock, no expired/low-data/overstock items) | Medium | Medium | Design seed fixtures explicitly covering healthy, low-stock, stockout, overstock, expired, near-expiry, and sparse-history products | Phase 5 |

---

## 5. Time-Management & Scope Risks

| ID | Risk | Likelihood | Impact | Mitigation Strategy | Target Phase |
|---|---|---|---|---|---|
| **TIM-01** | **Over-investing in P1/P2 extras** (AI copilot, complex charts, CSV exports) before P0 inventory/sales/PO/security work | High | Critical | Follow strict phase ordering (`PLAN.md` §1); freeze P1 features behind P0 stability gate; cut AI copilot first if behind schedule | Phase 0–7 |
| **TIM-02** | **UI polish or dead navigation items** failing completeness checks | Medium | Medium | Only render navigation items for implemented routes; build loading/empty/error states alongside each page | Phase 3–6 |

---

## 6. Deployment & Submission Risks

| ID | Risk | Likelihood | Impact | Mitigation Strategy | Target Phase |
|---|---|---|---|---|---|
| **DEP-01** | **Production migration or env-var drift** between local Supabase and hosted Supabase/Vercel | Medium | Critical | Keep migrations as the single source of truth; apply migrations to production before Vercel smoke test; test in incognito browser | Phase 9 |
| **DEP-02** | **Demo data leaking into real sign-ups** or mixed with user stores | Low | High | Scope demo data strictly to a dedicated Demo Store with a clear synthetic banner; new sign-ups create clean empty stores | Phase 2, 5, 9 |
| **DEP-03** | **Hackathon Git repository rule violation** (>10 MB repo, multiple branches, private repo, or committed `.env`) | Low | Critical | Enforce single `main` branch from Phase 0; verify `git branch --list`, repo size, and `git log` secret scan in Phase 8 & 9 | Phase 0, 8, 9 |

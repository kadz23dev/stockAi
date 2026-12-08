# StockMind AI — Technical Requirements Document (TRD)

**Version:** 1.0  
**Architecture style:** Modular monolith  
**Deployment target:** Vercel + Supabase

## 1. Recommended stack

| Layer | Technology | Responsibility |
|---|---|---|
| Web framework | Next.js App Router, stable version supported by environment | Routing, server components, route handlers |
| Language | TypeScript, strict mode | Type safety |
| UI | React, Tailwind CSS, shadcn/ui | Accessible interface |
| Database | Supabase PostgreSQL | Persistent relational data |
| Authentication | Supabase Auth | Identity and sessions |
| Authorization | Server-side checks + PostgreSQL RLS | Store and role boundaries |
| Validation | Zod | Request and form validation |
| Charts | Recharts | Analytics visualization |
| Unit/integration tests | Vitest | Business logic and service tests |
| Browser tests | Playwright | Critical user journeys |
| Accessibility checks | axe-core / Playwright integration | Automated accessibility checks |
| Hosting | Vercel | Public web deployment |

Use the currently supported stable versions at implementation time. Do not blindly pin obsolete versions from this document.

## 2. Architecture principles
- Modular monolith; do not introduce microservices for the hackathon MVP.
- Business calculations must be pure functions separated from React components.
- All sensitive writes must pass through authenticated server-side services or secure database RPCs.
- Database constraints and transactions are the final protection for stock integrity.
- RLS is mandatory as defense in depth, not a substitute for application authorization.
- The browser must never receive service-role credentials or private AI keys.
- Use migrations as the source of truth for schema changes.

## 3. Suggested folder structure

```text
stockmind-ai/
├── app/
│   ├── (marketing)/
│   ├── (auth)/
│   ├── (dashboard)/
│   │   ├── dashboard/
│   │   ├── inventory/
│   │   ├── sales/
│   │   ├── purchases/
│   │   ├── suppliers/
│   │   ├── insights/
│   │   └── settings/
│   └── api/
├── components/
│   ├── ui/
│   ├── layout/
│   ├── dashboard/
│   ├── inventory/
│   └── forms/
├── lib/
│   ├── supabase/
│   ├── auth/
│   ├── validation/
│   ├── services/
│   ├── analytics/
│   └── utils/
├── domain/
│   ├── forecasting/
│   ├── replenishment/
│   ├── expiry/
│   └── inventory/
├── tests/
│   ├── unit/
│   ├── integration/
│   └── e2e/
├── supabase/
│   └── migrations/
├── public/
├── docs/
├── .env.example
├── README.md
└── package.json
```

Adapt this structure to the actual Next.js version and avoid creating empty abstractions.

## 4. Domain modules

### Identity and tenancy
- Resolve the authenticated user on the server.
- Read the `stockmind_active_store_id` HTTP-only cookie (`Secure` in production, `SameSite=Lax`, `Path=/`) and validate active store membership from `store_members` on every request.
- Never trust the cookie or a client-supplied `store_id` as authorization; reject invalid or unauthorized store selections.
- Validate role permissions (`owner` vs `inventory_manager`) for each action.

### Inventory
- Product metadata is separate from batch-level quantity.
- Stock changes must create append-only stock movement records.
- Enforce unit-based quantity precision at both Zod and database boundaries (reject invalid precision rather than silently rounding):
  - Discrete units (`piece`, `bottle`, `pack`, `carton`): integer quantities only.
  - Measured units (`kg`, `g`, `L`, `ml`): up to 3 decimal places (`numeric(12,3)`).
- Cost accounting: `inventory_batches.unit_cost` is the source of truth for inventory valuation (`SUM(quantity_on_hand * batch_unit_cost)`). `products.unit_cost` is the default purchase-cost estimate for reorder recommendations. Receiving stock saves actual cost on the new batch without overwriting historical batch costs. Display a data-quality warning if batch cost data is missing.
- Store currency as a store-level setting. Demo may default to INR, but do not hardcode currency formatting throughout business logic.

### Sales
- Validate quantity > 0 and unit precision rules.
- Verify sufficient sellable stock (`expiry_date >= store_local_today` or `expiry_date IS NULL`). Batches with `expiry_date < store_local_today` are expired and cannot be sold.
- Allocate batches using FEFO when expiry dates exist (`expiry_date == store_local_today` is sellable with an urgent expiry warning).
- Commit sale, sale items, allocations, batch deductions, and movements atomically.
- Prevent duplicate submission with store-scoped `idempotency_key` protection (also required for PO receipts, stock adjustments, and waste recording).

### Purchasing
- Purchase order status transitions must be validated.
- Receiving a purchase order creates new inventory batches (preserving historical batch costs), receipt records, and stock movements atomically.
- Only non-overdue `ordered` and `partially_received` POs contribute to expected incoming stock; `draft`, `cancelled`, and overdue (`expected_delivery_date < store_local_today`) POs are excluded from reliable incoming stock (overdue POs are flagged).
- Partial receipts must be supported and guarded by idempotency keys.

### Analytics
- Metrics must be derived from persisted records.
- Do not store redundant dashboard totals unless there is a clear consistency strategy.
- Keep aggregation queries scoped by store.
- Cache only where invalidation is reliable.

## 5. Forecasting and decision logic

### Demand estimate
For product p, calculate daily average demand over available windows:

- `D7`: total units sold in the most recent 7 days / 7.
- `D14`: total units sold in the most recent 14 days / 14.
- `D30`: total units sold in the most recent 30 days / 30.

Baseline weighted daily demand:

`forecast_daily = 0.50 * D7 + 0.30 * D14 + 0.20 * D30`

Rules:
- Use actual completed sales only; exclude cancelled/returned transactions unless return handling is explicitly modelled.
- Use `stores.timezone` for all daily window (`D7`, `D14`, `D30`) and expiry date boundaries.
- Include only windows with complete historical sales data. If some windows are unavailable, use available windows, renormalize their weights to sum to `1.0`, mark as `low_data`, and show the available history period.
- If fewer than 7 complete days are available, calculate an observed daily average over complete days only, label clearly as a low-data estimate, and do not claim statistical confidence.
- If no valid historical sales data exists, do not fabricate demand: display `insufficient_data` and use configured manual stock thresholds (`safety_stock`) only for basic alerts.

### Reorder point
`reorder_point = forecast_daily * supplier_lead_time_days + safety_stock`

A simple MVP safety stock can be configurable by product or calculated using a documented rule. Do not imply statistical service-level optimization unless implemented.

### Suggested order quantity
Reservations are out of scope for the MVP.

`inventory_position = sellable_on_hand + eligible_incoming_quantity`

`target_stock = forecast_daily * (lead_time_days + review_period_days) + safety_stock`

`suggested_order_qty = max(0, ceil(target_stock - inventory_position))`

Apply pack-size/minimum-order constraints only when those fields are available and documented.

### Overstock & dead stock
- Flag **potential overstock** when `days_of_supply > 45` OR `sellable_on_hand > 2 * target_stock`.
- Flag **potential dead stock** separately when a product has remaining sellable stock and 0 completed sales in the last 30 complete days.
- Always display the exact triggering condition. These are configurable MVP business rules.

### Expiry exposure
For each batch (using `stores.timezone`):
- `days_to_expiry = expiry_date - store_local_today`
- `expiry_date == store_local_today` is sellable with an urgent warning; `expiry_date < store_local_today` is expired and excluded from sellable stock.
- Estimate expected demand before expiry using `forecast_daily * remaining_days`.
- Allocate expected demand across non-expired batches using FEFO.
- `potential_excess_qty = max(0, batch_qty - allocated_expected_demand)`
- `potential_exposure = potential_excess_qty * batch_unit_cost`

This is a risk estimate, not a guaranteed waste amount. Avoid double-counting expected demand across multiple batches.

### Inventory health
If a composite score is used, document every component, normalization, and weight in the UI or help text. Do not use arbitrary numbers disguised as an industry-standard score. Prefer a transparent status classification if time is limited.

## 6. API/service requirements
Use **Next.js JSON Route Handlers** (`app/api/**`) for all mutations and API operations, **Server Components** for initial page data reads, and **shared domain services** with **Zod** validation.

| Operation | Authorization | Validation |
|---|---|---|
| List products / categories / suppliers | `owner` or `inventory_manager` | Pagination/filter schema |
| Create/update/archive product | `owner` or `inventory_manager` | Product schema + unit precision |
| Manage store settings / members | `owner` only | Store/member schema |
| Record sale | `owner` or `inventory_manager` | Sale schema; FEFO sellable stock + idempotency |
| Adjust stock / record waste | `owner` or `inventory_manager` | Reason + unit precision + idempotency |
| Create/update purchase order | `owner` or `inventory_manager` | Supplier and item validation |
| Receive purchase order | `owner` or `inventory_manager` | Valid status, remaining qty, unit cost, idempotency |
| Get analytics / recommendations | `owner` or `inventory_manager` | Date range / store-scoped schema |
| Ask AI insight (P1) | `owner` or `inventory_manager` | Prompt length and context limits |

Prefer `SECURITY INVOKER` for PostgreSQL functions. Where `SECURITY DEFINER` is genuinely required, explicitly verify `auth.uid()`, store membership, and role permissions, set a safe `search_path`, revoke execution from `PUBLIC` and `anon`, grant execution only to `authenticated`, and cover with integration tests.

Return consistent errors with safe messages. Never leak SQL details, tokens, or stack traces to clients.

## 7. Environment variables

`.env.example` should list names and safe placeholders only:

```dotenv
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
GEMINI_API_KEY=
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

Only include variables actually used. `SUPABASE_SERVICE_ROLE_KEY` and `GEMINI_API_KEY` must be server-only. Prefer avoiding service-role usage in ordinary user workflows; use user-scoped Supabase clients and RLS where possible.

## 8. Performance requirements
- Paginate product, sales, and purchase-order lists.
- Add indexes for store-scoped foreign keys, common filters, and date queries.
- Avoid N+1 queries.
- Aggregate dashboard data in SQL or a server-side service.
- Debounce free-text search.
- Avoid polling unless live updates are necessary.
- Add sensible loading skeletons without blocking the entire dashboard.
- Measure actual performance; do not claim performance improvements without measurement.

## 9. Observability and error handling
- Log server errors with request correlation identifiers where practical.
- Never log credentials, session tokens, or sensitive customer data.
- Show actionable user-facing errors.
- Record audit-relevant stock changes.
- Provide a health check only if it does not expose sensitive infrastructure details.

## 10. Definition of technical completion
- TypeScript check passes.
- Lint passes.
- Migrations apply to a clean database.
- RLS policies are tested.
- Critical unit/integration/E2E tests pass.
- No secrets are committed.
- Production build succeeds.
- Deployed smoke test succeeds.

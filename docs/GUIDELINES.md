# StockMind AI — Antigravity Development Guidelines

These instructions govern how the coding agent should work. They are intended to reduce incomplete implementations, unsafe shortcuts, and unverified claims.

## 1. Operating rules
- Read `PRD.md`, `TRD.md`, `DESIGN.md`, `PLAN.md`, `ARCHITECTURE.md`, `DATABASE_SCHEMA.md`, `API_DOCUMENTATION.md`, `USER_FLOWS.md`, and `ACCEPTANCE_CRITERIA.md` before coding.
- Treat these documents as the product contract.
- If requirements conflict, stop and report the conflict; do not silently invent behavior.
- Inspect the existing repository before changing files.
- Work in small phases and keep the application runnable.
- Do not claim completion until the feature has been tested.

## 2. Git and repository rules
- Configure Git before development, as required by the event.
- Use exactly one branch: `main`.
- Commit coherent milestones to `main`.
- Never commit `.env`, tokens, service-role keys, private data, build output, `node_modules`, or large generated datasets.
- Keep the GitHub repository under 10 MB. Use small seeded fixtures and scripts rather than large binaries.
- Verify `git branch --list` shows only `main`.
- Verify `git status` before submission.

## 3. Coding standards
- TypeScript strict mode.
- Avoid `any`; use typed schemas and domain types.
- Keep business logic out of UI components.
- Use Zod at trust boundaries.
- Prefer small, cohesive modules.
- Avoid duplicated calculations.
- Avoid unnecessary dependencies.
- Do not suppress compiler/linter errors to make checks pass.
- Do not use placeholder handlers or buttons that do nothing.
- Do not leave TODOs in P0 functionality.
- Use explicit error and empty states.

## 4. Data integrity rules
- All stock changes must be represented in the append-only stock movement ledger (no `UPDATE`/`DELETE` for ordinary users).
- Sales, purchase receipts, stock adjustments, and waste recording must be atomic and protected by store-scoped idempotency keys.
- Enforce unit-based quantity precision (integer for `piece`, `bottle`, `pack`, `carton`; up to 3 decimal places for `kg`, `g`, `L`, `ml`); reject invalid quantities rather than silently rounding.
- Never accept a negative sale quantity or silently permit stock below zero.
- Validate purchase-order state transitions.
- Preserve historical batch `unit_cost` data; save actual received cost on new batches without overwriting existing batches.
- Use database constraints and transactions with row-level locking (`FOR UPDATE`), not only client-side checks.

## 5. Security rules
- Authentication is required for all private application routes and data.
- Enforce store membership and role authorization (`owner` vs `inventory_manager`) on the server using JSON Route Handlers for mutations.
- Validate the `stockmind_active_store_id` HTTP-only cookie against `store_members` on every request; never trust it as authorization.
- Enable RLS on every store-owned table.
- Prefer `SECURITY INVOKER` for PostgreSQL functions; where `SECURITY DEFINER` is required, verify `auth.uid()`, membership, and role, set safe `search_path`, revoke from `PUBLIC`/`anon`, and grant only to `authenticated`.
- Test cross-tenant access with two distinct test users/stores.
- Never trust `store_id`, role, price, stock quantity, or user ID sent by the browser.
- Never expose service-role or AI API keys in client bundles.
- Do not log secrets or session tokens.
- Validate file type and size if uploads are implemented.
- Use safe error messages; do not expose stack traces or database internals.

## 6. AI safety and correctness
- AI is an explanatory assistant, not the source of truth.
- Retrieve authorized data first; pass only the minimum necessary summary to the model.
- The model must not invent quantities, sales, costs, suppliers, or savings.
- Require the model to cite the product names and values from the provided context in its answer.
- If data is missing, it must say so.
- Never let the model directly mutate stock, create purchase orders, or approve purchases.
- Keep deterministic calculations in TypeScript/SQL, not in an unconstrained prompt.
- If the API is unavailable, the core application must still work.

## 7. Testing rules
After each phase:
1. Run TypeScript checks.
2. Run lint.
3. Run relevant unit/integration tests.
4. Fix failures before moving on.

Before submission:
- Test fresh database migration.
- Test sign-up/sign-in/sign-out.
- Test role restrictions.
- Test cross-store isolation.
- Test product CRUD.
- Test sale stock deduction and insufficient-stock rejection.
- Test purchase receipt and duplicate receipt prevention.
- Test forecasting with zero, sparse, and normal history.
- Test expiry edge cases.
- Test dashboard values against database fixtures.
- Run Playwright critical journeys.
- Run automated accessibility checks and keyboard review.
- Test production deployment, not just localhost.

## 8. UX rules
- Follow `DESIGN.md`.
- All forms need labels, validation, and clear errors.
- All controls must be keyboard operable.
- Do not communicate status by color alone.
- Charts need text summaries.
- Respect reduced motion.
- Provide loading, empty, and error states.
- Never use fake buttons or decorative controls that appear functional.

## 9. Demo data rules
- Seed data must be synthetic and clearly labelled as demo data.
- Include realistic edge cases, not only healthy inventory.
- Never mix demo data with a real store's records.
- Provide a repeatable seed script.
- Do not use fabricated demo values as evidence of real-world savings or forecast accuracy.

## 10. Definition of done for every task
A task is done only when:
- Implementation exists.
- Authorization and validation are in place where applicable.
- Relevant tests exist and pass.
- Loading/error/empty states are covered.
- No console errors or lint/type errors are introduced.
- Documentation is updated if behavior or API changes.
- The feature is verified in the browser when it is user-facing.

## 11. Agent response format
At the end of each phase, report:
- Files created/modified.
- Functionality implemented.
- Commands executed.
- Test results with counts.
- Known limitations.
- Security implications.
- Next phase recommendation.

Never report “all tests pass” unless the commands were actually run and succeeded.

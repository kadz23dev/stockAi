# StockMind AI — Intelligent Inventory Management & Decision Support

**Don't just track inventory. Predict what you need, prevent what you lose.**

## Project Overview
- **Challenge Vertical:** Campus & Industries | Build Smarter Ecosystems
- **Target Persona & Use Case:** Industrial / Business — Small grocery stores and mini-supermarkets
- **Problem:** Small grocery retailers often rely on manual counts or disconnected spreadsheets, leading to stockouts on popular items, undetected expiry waste on perishables, and poor visibility into inventory health.
- **Solution:** StockMind AI provides a unified operational dashboard, validated inventory catalog, atomic-style stock operations (add, sale, reasoned adjustment), and deterministic decision-support alerts.

## Approach & Logic
1. **Product & Inventory Data:** Products track `name`, `sku`, `category`, `unit` (discrete: `piece`, `bottle`, `pack`, `carton`; measured: `kg`, `g`, `L`, `ml`), `purchaseCost`, `sellingPrice`, `currentStock`, `reorderThreshold`, and optional `expiryDate`.
2. **Stock Operations:** Operators record **Sales**, **Stock Additions**, or **Adjustments** (requiring a reason). Operations enforce unit precision (integers for discrete units; up to 3 decimals for measured units), block negative stock, block sales of expired items, and prevent duplicate submissions via `idempotencyKey`.
3. **Reorder & Low-Stock Decisions:** Products with `currentStock === 0` are flagged **Out of Stock** (critical); products with `0 < currentStock <= reorderThreshold` are flagged **Low Stock** (warning).
4. **Expiry Decisions:** Using the local calendar date: `expiryDate < today` is **Expired** (blocked from sale); `expiryDate === today` is **Expires Today** (sellable with urgent warning); `1–7 days` remaining is **Expiring Soon**.
5. **Inventory Intelligence:** Displays deterministic low-stock alerts, expiry warnings, and a rule-based Store Decision Assistant summary. Demand-based overstock warnings (>45 days of supply) only activate when ≥7 distinct days of sales history exist; otherwise the app explicitly reports **Insufficient Data** rather than fabricating forecasts.

## Architecture
- **Framework:** Next.js 15 (App Router), React 19, TypeScript (`strict: true`), Tailwind CSS, Zod, Vitest, Lucide React.
- **Structure:**
  - `app/` — Dashboard (`/`), Inventory (`/inventory`), Stock Operations (`/operations`), Purchase Orders (`/purchases`), Intelligence (`/intelligence`), Health API (`/api/health`)
  - `domain/` — Pure business calculations and types (`domain/inventory/calculations.ts`, `domain/types.ts`)
  - `lib/validation/` — Zod boundary schemas (`schemas.ts`)
  - `lib/demo/` — Synthetic seed dataset (`seed.ts`) and Zod-validated `localStorage` persistence (`storage.ts`)
  - `components/` — Accessible UI shell, status badges, product modals, and `InventoryProvider`
- **Data Storage Mode & Limitations:** Currently runs in **Demo Mode (`localStorage`)** because Supabase credentials are not configured. Changes persist locally in your browser with a **Reset Demo Data** button; there is no multi-user backend or fake authentication.

## How to Run Locally
**Prerequisites:** Node.js 20+ LTS and npm.
```bash
npm install
npm run typecheck
npm run lint
npm test
npm run build
npm run start
```
For local development:
```bash
npm run dev
```

## Assumptions
- Sample grocery data in Demo Mode is synthetic and labelled as such.
- Currency defaults to INR (`₹`) for the MVP demonstration.
- Overstock forecasting requires at least 7 distinct days of recorded sales before flagging excess supply.

## Testing (Verified Results)
All checks were executed locally after the final code edit:
- `npm run typecheck` (`tsc --noEmit`): **PASSED** (0 errors)
- `npm run lint` (`next lint`): **PASSED** (0 warnings or errors)
- `npm test` (`vitest run`): **PASSED** (30/30 tests across `tests/unit/inventory.test.ts`, `tests/unit/security.test.ts`, and `tests/unit/api.test.ts`)
- `npm run build` (`next build`): **PASSED** (all routes built cleanly)
- `npm audit`: Executed and reported in the final audit summary.

## Security
See [SECURITY.md](file:///e:/Downloads/StockMind_AI_Documentation_Pack/stockmind-ai/SECURITY.md) for implemented protections (Zod validation, unit precision enforcement, negative-stock & expired-sale blocks, idempotency keys, HTTP security headers including CSP, and secret hygiene) and honest Demo Mode limitations.

## Deployment
- **Live Website:** https://stock-ai-orn4.vercel.app/ (Vercel Production — verified `HTTP 200` across `/`, `/inventory`, `/operations`, `/purchases`, `/intelligence`, `/login`, and `/api/health` returning `"mode": "firebase"` with HSTS, CSP, `X-Frame-Options: DENY`, and `X-Content-Type-Options: nosniff` active)
- **Public GitHub Repository:** https://github.com/shubhamaher-tech/stockAi (single `main` branch, `< 1 MB`)

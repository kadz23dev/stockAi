# StockMind AI — Intelligent Inventory Management & Decision Support

**Don't just track inventory. Predict what you need, prevent what you lose.**

---

## 1. Hackathon Alignment & Project Overview
- **Problem Statement Theme:** Campus & Industries | Build Smarter Ecosystems
- **Selected Vertical:** Industrial / Business Environment (Inventory Management, Workflow Automation, Business Analytics, and Intelligent Decision-Making)
- **Target Persona:** Small grocery store owners and mini-supermarket inventory managers
- **Real-World Problem:** Independent grocery retailers and mini-supermarkets commonly rely on manual counts, intuition, and disconnected spreadsheets. This leads to four recurring operational failures:
  1. **Stockouts** on fast-moving staples before replenishment arrives.
  2. **Perishable Expiry & Waste** when near-expiry stock is not identified early.
  3. **Overstocking** tying up working capital in slow-moving inventory.
  4. **Low Decision Visibility** into real-time valuation, audit history, and why an item needs action.
- **Proposed Solution:** StockMind AI is a full-stack Next.js + TypeScript + Firebase decision-support platform that unifies product catalog management, unit-precision stock operations, purchase-order receiving, and deterministic inventory intelligence in a single auditable workflow.

---

## 2. Implemented Features & Core Workflow
1. **Store Overview Dashboard (`/`):**
   - Single-pass `O(n)` KPIs: Total Products, Inventory Valuation (`₹`), Total Stock Units, Low-Stock & Out-of-Stock counts, and Expiring/Expired counts.
   - Rule-based **Store Decision Assistant** summarizing urgent reorder and expiry actions derived directly from live store state.
   - Priority Alerts and Recent Stock Activity feeds with clear empty states.
2. **Inventory Catalog (`/inventory`):**
   - Search by name/SKU/category, filter by stock status (`healthy`, `low_stock`, `out_of_stock`), and paginated table / mobile card views (`25` items/page).
   - Add Product and Edit Product dialogs with strict Zod validation (unique SKU, non-negative costs/prices, discrete integer vs. 3-decimal measured unit precision).
   - **Product Detail Modal** displaying unit margin, valuation, expiry status, and product-specific audit history.
   - Formula-injection-safe **CSV Export**.
3. **Stock Operations (`/operations`):**
   - Record **Sales**, **Stock Additions**, and **Reasoned Adjustments** (mandatory reason for adjustments).
   - Enforces non-negative stock, blocks sales of expired products (`expiryDate < today`), prevents duplicate submissions via `idempotencyKey`, and exports audit history CSV safely.
4. **Purchase Orders & Receiving (`/purchases`):**
   - Full PO workflow: **Draft → Ordered → Received** (or **Cancelled**) with unit-precision validation, invalid-transition guards, and idempotent stock receiving directly into inventory and operation history.
5. **Inventory Intelligence (`/intelligence`):**
   - Deterministic **Low-Stock / Stockout** alerts against reorder thresholds.
   - **Expiry Warnings** (`expired`, `expiring_today` urgent clearance, `expiring_soon` `<= 7` days).
   - **Overstock Analysis** (`> 45` days of supply) gated behind a strict `>= 7` distinct sales days threshold—displaying an honest **Insufficient Data** notice rather than fabricating demand forecasts.
6. **Authentication & Cloud Sync (`/login`, `/api/health`):**
   - Supports **Firebase Authentication** (Email/Password) and per-user **Firebase Realtime Database** store sync (`/stores/{uid}`) when `NEXT_PUBLIC_FIREBASE_*` environment variables are configured, with an automatic, clearly labelled **Demo Mode (`localStorage`)** fallback when signed out or unconfigured.

---

## 3. Technical Architecture & Code Quality
- **Stack:** Next.js 15 (App Router), React 19, TypeScript (`strict: true`), Tailwind CSS, Zod (`.strict()` boundary schemas), Vitest, Lucide React, Firebase Auth & Realtime Database REST APIs.
- **Modular Domain Architecture (`O(n)` single-pass calculations):**
  - `domain/inventory/status.ts` — Calendar date, expiry classification, and stock status helpers.
  - `domain/inventory/operations.ts` — Atomic-style product CRUD and stock operations with idempotency and unit precision guards.
  - `domain/inventory/purchasing.ts` — Purchase order lifecycle transitions and idempotent receiving.
  - `domain/inventory/analytics.ts` — Single-pass `O(n + m)` dashboard metrics and intelligence report engine.
  - `domain/inventory/csv.ts` — RFC 4180 CSV serialization with spreadsheet formula-injection neutralization.
  - `lib/firebase/client.ts` — Isolated Firebase Auth & Realtime Database REST client.
  - `lib/demo/storage.ts` — `.strict()` Zod-validated `localStorage` fallback persistence.
  - `lib/utils/` — Shared `formatCurrency`, `downloadCsvFile`, and `useModalFocusTrap` accessibility hook.
  - `components/ui/` — Shared `FeedbackBanner`, `LoadingSkeleton`, and `StatusBadge` primitives.

---

## 4. Assumptions
- Currency defaults to INR (`₹`) for the retail MVP.
- Discrete units (`piece`, `bottle`, `pack`, `carton`) require integer quantities; measured units (`kg`, `g`, `L`, `ml`) allow up to 3 decimal places and reject invalid precision without rounding.
- Products with `expiryDate === today` are sellable with an urgent warning; products with `expiryDate < today` are expired and blocked from sale.
- Overstock forecasting activates only when `>= 7` distinct days of recorded sales exist.

---

## 5. How to Run Locally
**Prerequisites:** Node.js 20+ LTS and npm.
```bash
npm install
cp .env.example .env.local   # Optional: add NEXT_PUBLIC_FIREBASE_* keys for Firebase mode
npm run typecheck
npm run lint
npm test
npm run build
npm run start
```

---

## 6. Verified Testing & Security
All checks were executed locally after the final code edit:
- `npm run typecheck` (`tsc --noEmit`): **PASSED** (`0` errors)
- `npm run lint` (`next lint`): **PASSED** (`0` warnings or errors)
- `npm test` (`vitest run`): **PASSED** (**33/33** tests across `tests/unit/inventory.test.ts`, `tests/unit/security.test.ts`, `tests/unit/firebase.test.ts`, and `tests/unit/api.test.ts`)
- `npm run build` (`next build`): **PASSED** (`10/10` routes built cleanly)
- **Security:** Live HTTP headers (`Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, `Content-Security-Policy`), `.strict()` Zod schemas, CSV formula-injection escaping, and `0` committed secrets. See [SECURITY.md](file:///e:/Downloads/StockMind_AI_Documentation_Pack/stockmind-ai/SECURITY.md) for full details and Demo Mode limitations.

---

## 7. Deployment
- **Live Website:** https://stock-ai-orn4.vercel.app/ (Vercel Production — verified `HTTP 200` across `/`, `/inventory`, `/operations`, `/purchases`, `/intelligence`, `/login`, and `/api/health` returning `"mode": "firebase"`)
- **Public GitHub Repository:** https://github.com/shubhamaher-tech/stockAi (single `main` branch, `< 1 MB`)

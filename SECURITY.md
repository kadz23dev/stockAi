# StockMind AI — Security Posture & Limitations

## 1. Current Data & Auth Modes
StockMind AI supports two modes:
- **Firebase Mode** (when `NEXT_PUBLIC_FIREBASE_API_KEY` and `NEXT_PUBLIC_FIREBASE_DATABASE_URL` are configured and the user signs in on `/login`): Uses Firebase Authentication (Email/Password) and syncs inventory, operations, and purchase orders to Firebase Realtime Database scoped per authenticated user (`/stores/{uid}`).
- **Demo Mode (`localStorage` fallback)** (when Firebase env vars are not configured or the user has not signed in): Uses synthetic sample grocery data persisted in browser `localStorage`. No fake passwords or fake logins are simulated.

## 2. Implemented Protections
- **Input & Storage Validation:** All product creations, edits, stock operations, purchase orders, and persisted payloads are validated with strict Zod schemas (`.strict()`), rejecting unexpected keys, oversized arrays (`max(2000)` / `max(5000)`), non-finite numbers, negative prices/stock, invalid SKUs, malformed dates, and invalid unit precision.
- **Inventory Integrity:** Pure domain logic (`domain/inventory/calculations.ts`) blocks negative stock, prevents selling expired products, requires reasons for adjustments, and deduplicates repeated sales and PO receipts via `idempotencyKey`.
- **CSV Injection Protection:** `escapeCsvCell` neutralizes spreadsheet formula payloads (`=`, `+`, `-`, `@`, `\t`, `\r`) in inventory and operation CSV exports.
- **HTTP Security Headers:** `next.config.ts` sets `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`, `Permissions-Policy`, `Content-Security-Policy`, and `poweredByHeader: false`.
- **Secret Hygiene:** `.env.local` is gitignored; `.env.example` contains safe placeholders only; `0` secrets are committed to Git.

## 3. Known Limitations & Production Requirements
1. **Firebase Console Rules:** Production Firebase Realtime Database security depends on configuring `.read` / `.write` rules (`auth != null && auth.uid == $uid`) and enabling Email/Password Auth in Firebase Console.
2. **Client Session Storage:** Firebase `idToken` is held in browser `sessionStorage` rather than HTTP-only server cookies.
3. **Audit:** No independent external penetration test has been performed on this hackathon MVP.

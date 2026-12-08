# StockMind AI — Security Posture & Limitations

## 1. Current Data Mode
StockMind AI currently runs in **Demo Mode (`localStorage`)** because no Supabase environment credentials (`.env` / `.env.local`) are configured.
- All sample inventory records are **synthetic**.
- Changes persist in the user's own browser `localStorage` (`stockmind_demo_products_v1`, `stockmind_demo_operations_v1`).
- No authentication or server-side database is claimed in Demo Mode.

## 2. Implemented Protections
- **Input Validation:** All product creations, edits, and stock operations are validated with strict Zod schemas (`lib/validation/schemas.ts`), rejecting non-finite numbers, negative prices/stock, invalid SKU characters, malformed dates, and invalid unit precision (integers for discrete units; max 3 decimals for measured units).
- **Inventory Integrity:** Pure domain logic (`domain/inventory/calculations.ts`) blocks negative stock, prevents selling expired products, requires reasons for adjustments, and deduplicates repeated operations via `idempotencyKey`.
- **Tamper-Resilient Storage Parsing:** `lib/demo/storage.ts` validates persisted `localStorage` JSON against strict Zod schemas (`parseDemoStatePayload`) and safely falls back to clean defaults if storage is malformed.
- **HTTP Security Headers:** `next.config.ts` sets `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`, `Permissions-Policy`, `Content-Security-Policy`, and `poweredByHeader: false`.
- **Secret Hygiene:** No secrets, tokens, or `.env` files are committed. `.env.example` contains safe placeholders only.

## 3. Known Limitations & Production Requirements
Before using StockMind AI with real store, financial, or customer data:
1. **Authentication & Multi-Tenancy:** Enable Supabase Auth and server-side store membership resolution (`store_members` + `stockmind_active_store_id` HTTP-only cookie).
2. **Database Persistence & RLS:** Apply PostgreSQL migrations with Row-Level Security (`RLS`) enabled on every store-owned table and atomic PostgreSQL RPCs (`FOR UPDATE`) for stock mutations.
3. **Audit & Penetration Testing:** No independent external penetration test has been performed on this hackathon MVP.

# StockMind AI — System Architecture

## 1. Context

StockMind is a multi-tenant retail inventory application. A tenant is a store. Users may belong to one or more stores with a role per membership.

## 2. Logical architecture

```text
Browser
  |
  v
Next.js application
  |-- Server Components (initial authenticated data reads)
  |-- Presentation components
  |-- Auth/session & stockmind_active_store_id cookie resolution
  |-- JSON Route Handlers (all mutations & API operations)
  |-- Zod request validation (including unit quantity precision)
  |-- Authorization and store context (owner | inventory_manager)
  |-- Domain services
       |-- Inventory service
       |-- Sales service
       |-- Purchasing service
       |-- Forecasting engine (pure functions)
       |-- Expiry/risk engine (pure functions)
       |-- Analytics service
       |-- AI explanation service (optional)
  |
  v
Supabase PostgreSQL
  |-- Auth identity
  |-- Store membership
  |-- Products and batches
  |-- Sales and sale items
  |-- Purchase orders
  |-- Stock movements
  |-- RLS policies
```

## 3. Trust boundaries
- Browser input is untrusted.
- Server actions and route handlers must authenticate and authorize every operation.
- Database RLS must independently constrain tenant data.
- AI provider output is untrusted and must be treated as explanatory text, never as executable instructions.
- External API failures must not break core inventory functions.

## 4. Transaction boundaries
A sale transaction must atomically:
1. validate user/store access;
2. lock or safely update eligible batch rows;
3. ensure sufficient quantity;
4. create sale and sale items;
5. decrement batch quantities;
6. create stock movement records.

A purchase receipt must atomically:
1. validate purchase order, idempotency key, and remaining receivable quantities;
2. create new inventory batches with actual received unit cost (never overwriting historical batch costs);
3. create purchase receipt and append-only stock movement records;
4. update received quantities and order status.

Use PostgreSQL functions/RPCs (`SECURITY INVOKER` preferred; where `SECURITY DEFINER` is required, verify `auth.uid()`, store membership, and role, set `search_path`, and restrict `EXECUTE` to `authenticated`) with row-level locking (`FOR UPDATE`). Do not implement multi-step stock mutation as unrelated browser requests.

## 5. Tenant isolation
- `store_members` maps authenticated users to stores and roles (`owner`, `inventory_manager`).
- Active store selection uses the HTTP-only `stockmind_active_store_id` cookie (`Secure` in production, `SameSite=Lax`, `Path=/`), validated against `store_members` on every request and never trusted as authorization.
- Store-owned tables include `store_id`.
- RLS policies verify membership using `auth.uid()`.
- Role checks are applied for write operations; `stock_movements` is append-only for ordinary users.
- Composite foreign keys or server validation prevent references across stores.
- Test with at least two stores and two users.

## 6. Failure handling
- Validation failure: return field-level errors.
- Unauthorized: return 401/403 without leaking record existence unnecessarily.
- Missing record: return safe 404.
- Insufficient stock: return domain-specific conflict.
- Duplicate request: return the existing result or a safe duplicate response.
- Database/provider outage: show retryable error; do not fake success.

## 7. AI boundary
The AI assistant receives a compact, authorized, server-generated context object containing relevant product metrics and definitions. It can explain that context and suggest a human review. It cannot execute SQL, choose arbitrary store IDs, mutate inventory, or place orders.

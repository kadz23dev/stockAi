# StockMind AI — Database Schema Specification

This is a logical schema specification. Implement it through versioned SQL migrations and adapt exact types to the chosen Supabase/PostgreSQL version.

## 1. Core tables

### stores
- `id uuid primary key`
- `name text not null`
- `currency_code char(3) not null default 'INR'`
- `timezone text not null`
- `created_at timestamptz not null default now()`

### profiles
- `id uuid primary key references auth.users(id)`
- `display_name text`
- `created_at timestamptz not null default now()`

### store_members
- `id uuid primary key`
- `store_id uuid not null references stores(id)`
- `user_id uuid not null references profiles(id)`
- `role text not null check (role in ('owner','inventory_manager'))`
- `created_at timestamptz not null default now()`
- unique (`store_id`, `user_id`)

### categories
- `id uuid primary key`
- `store_id uuid not null references stores(id)`
- `name text not null`
- unique (`store_id`, `name`)

### suppliers
- `id uuid primary key`
- `store_id uuid not null references stores(id)`
- `name text not null`
- `contact_name text`
- `email text`
- `phone text`
- `lead_time_days integer not null default 1 check (lead_time_days >= 0)`
- `created_at timestamptz not null default now()`

### products
- `id uuid primary key`
- `store_id uuid not null references stores(id)`
- `category_id uuid`
- `supplier_id uuid`
- `sku text not null`
- `name text not null`
- `unit text not null check (unit in ('piece','bottle','pack','carton','kg','g','L','ml'))`
- `unit_cost numeric(12,2) not null check (unit_cost >= 0)` *(default purchase-cost estimate for reorder recommendations)*
- `selling_price numeric(12,2) not null check (selling_price >= 0)`
- `safety_stock numeric(12,3) not null default 0 check (safety_stock >= 0)`
- `review_period_days integer not null default 7 check (review_period_days > 0)`
- `is_active boolean not null default true`
- `created_at timestamptz not null default now()`
- `updated_at timestamptz not null default now()`
- unique (`store_id`, `sku`)

### inventory_batches
- `id uuid primary key`
- `store_id uuid not null references stores(id)`
- `product_id uuid not null references products(id)`
- `batch_code text`
- `quantity_on_hand numeric(12,3) not null check (quantity_on_hand >= 0)`
- `unit_cost numeric(12,2) not null check (unit_cost >= 0)` *(source of truth for actual inventory valuation)*
- `received_at timestamptz`
- `expiry_date date`
- `created_at timestamptz not null default now()`

### sales
- `id uuid primary key`
- `store_id uuid not null references stores(id)`
- `recorded_by uuid references profiles(id)`
- `sold_at timestamptz not null`
- `idempotency_key text`
- `created_at timestamptz not null default now()`
- unique (`store_id`, `idempotency_key`) where idempotency is used

### sale_items
- `id uuid primary key`
- `store_id uuid not null references stores(id)`
- `sale_id uuid not null references sales(id)`
- `product_id uuid not null references products(id)`
- `quantity numeric(12,3) not null check (quantity > 0)`
- `unit_price numeric(12,2) not null check (unit_price >= 0)`

For batch-level allocation, add a `sale_item_allocations` table linking sale items to batches and allocated quantities.

### purchase_orders
- `id uuid primary key`
- `store_id uuid not null references stores(id)`
- `supplier_id uuid not null references suppliers(id)`
- `status text not null check (status in ('draft','ordered','partially_received','received','cancelled'))`
- `expected_delivery_date date`
- `created_at timestamptz not null default now()`
- `updated_at timestamptz not null default now()`

### purchase_order_items
- `id uuid primary key`
- `store_id uuid not null references stores(id)`
- `purchase_order_id uuid not null references purchase_orders(id)`
- `product_id uuid not null references products(id)`
- `quantity_ordered numeric(12,3) not null check (quantity_ordered > 0)`
- `quantity_received numeric(12,3) not null default 0 check (quantity_received >= 0)`
- `unit_cost numeric(12,2) not null check (unit_cost >= 0)`

### purchase_order_receipts
- `id uuid primary key`
- `store_id uuid not null references stores(id)`
- `purchase_order_id uuid not null references purchase_orders(id)`
- `received_by uuid references profiles(id)`
- `idempotency_key text not null`
- `received_at timestamptz not null default now()`
- unique (`store_id`, `idempotency_key`)

### stock_movements
- `id uuid primary key`
- `store_id uuid not null references stores(id)`
- `product_id uuid not null references products(id)`
- `batch_id uuid`
- `movement_type text not null`
- `quantity_delta numeric(12,3) not null check (quantity_delta <> 0)`
- `reference_type text`
- `reference_id uuid`
- `idempotency_key text`
- `reason text`
- `created_by uuid references profiles(id)`
- `created_at timestamptz not null default now()`
- unique (`store_id`, `idempotency_key`) where `idempotency_key is not null`

### waste_records
- `id uuid primary key`
- `store_id uuid not null references stores(id)`
- `product_id uuid not null references products(id)`
- `batch_id uuid`
- `quantity numeric(12,3) not null check (quantity > 0)`
- `reason text not null`
- `unit_cost numeric(12,2) not null check (unit_cost >= 0)`
- `idempotency_key text not null`
- `recorded_at timestamptz not null default now()`
- unique (`store_id`, `idempotency_key`)

## 2. Optional tables
- `recommendations`: persisted recommendation snapshot, inputs, status, generated timestamp, and reviewed-by fields.
- `audit_logs`: security-sensitive administrative changes.
- `sale_item_allocations`: exact batch allocations for FEFO traceability.

## 3. Indexes
At minimum, consider:
- `store_members(user_id, store_id)`
- `products(store_id, is_active)`
- `products(store_id, sku)`
- `inventory_batches(store_id, product_id, expiry_date)`
- `sales(store_id, sold_at)`
- `sale_items(store_id, product_id)`
- `purchase_orders(store_id, status, expected_delivery_date)`
- `stock_movements(store_id, product_id, created_at)`
- `waste_records(store_id, recorded_at)`

Validate index usefulness with query patterns; avoid adding indexes indiscriminately.

## 4. Constraints and integrity
- Ensure product/category/supplier references belong to the same store.
- Ensure batch/product references belong to the same store.
- Ensure sale item/product references belong to the same store.
- Ensure purchase order/supplier/product references belong to the same store.
- Enforce unit-category quantity precision at database boundary (discrete units `piece`, `bottle`, `pack`, `carton` must be integers; measured units `kg`, `g`, `L`, `ml` up to 3 decimal places).
- Enforce valid status transitions in a transaction-safe service or database function.
- Stock quantity cannot become negative.
- All stock changes create append-only ledger movements.
- Use database transactions with row-level locking (`FOR UPDATE`) and store-scoped `idempotency_key` constraints for sale, receipt, adjustment, and waste operations.

## 5. RLS policy requirements
Enable RLS on every store-owned table. Policies must:
- allow SELECT only when `auth.uid()` has membership in the row's store;
- allow INSERT only when the authenticated user has an authorized membership in the target store;
- allow UPDATE/DELETE only for authorized roles and store membership (`stock_movements` must have no UPDATE/DELETE policies for ordinary users—append-only);
- restrict `stores` and `store_members` administrative mutations to `owner`;
- prevent users from changing a row's `store_id` to another tenant;
- apply equivalent protections to child records.

Prefer `SECURITY INVOKER` for PostgreSQL functions; where `SECURITY DEFINER` is required, verify `auth.uid()`, store membership, and role, set `search_path = public`, revoke from `PUBLIC`/`anon`, and grant only to `authenticated`. Do not use a policy that trusts a user-provided store ID or cookie without verifying membership. Test policies using separate authenticated users, not only the service role.

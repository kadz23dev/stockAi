import type {
  Product,
  StockOperation,
  StockOperationType,
} from "@/domain/types";
import {
  hasValidPrecision,
  isDiscreteUnit,
  type ProductInput,
} from "@/lib/validation/schemas";
import { getExpiryStatus, getLocalDateString } from "@/domain/inventory/status";

export type StockOperationResult =
  | {
      ok: true;
      duplicate: boolean;
      products: Product[];
      operations: StockOperation[];
      operation: StockOperation;
    }
  | {
      ok: false;
      code:
        | "PRODUCT_NOT_FOUND"
        | "INVALID_QUANTITY"
        | "INVALID_PRECISION"
        | "REASON_REQUIRED"
        | "INSUFFICIENT_STOCK"
        | "EXPIRED_PRODUCT";
      message: string;
    };

export type ProductMutationResult =
  | {
      ok: true;
      products: Product[];
      operations: StockOperation[];
      product: Product;
    }
  | {
      ok: false;
      code: "DUPLICATE_SKU" | "PRODUCT_NOT_FOUND";
      message: string;
      fieldErrors?: Record<string, string>;
    };

/**
 * Applies an inventory addition, sale, or reasoned adjustment atomically
 * with idempotency-key deduplication, unit precision checks, and non-negative guards.
 */
export function applyStockOperation(
  products: Product[],
  operations: StockOperation[],
  params: {
    productId: string;
    type: StockOperationType;
    quantity: number;
    reason: string;
    idempotencyKey: string;
    todayStr?: string;
    nowIso?: string;
  }
): StockOperationResult {
  const existingOp = operations.find(
    (op) => op.idempotencyKey === params.idempotencyKey
  );
  if (existingOp) {
    return {
      ok: true,
      duplicate: true,
      products,
      operations,
      operation: existingOp,
    };
  }

  const productIndex = products.findIndex((p) => p.id === params.productId);
  if (productIndex === -1) {
    return {
      ok: false,
      code: "PRODUCT_NOT_FOUND",
      message: "Selected product was not found.",
    };
  }

  const product = products[productIndex];
  const todayStr = params.todayStr ?? getLocalDateString();
  const nowIso = params.nowIso ?? new Date().toISOString();

  if (!Number.isFinite(params.quantity) || params.quantity === 0) {
    return {
      ok: false,
      code: "INVALID_QUANTITY",
      message: "Quantity must be a non-zero number.",
    };
  }

  if ((params.type === "add" || params.type === "sale") && params.quantity < 0) {
    return {
      ok: false,
      code: "INVALID_QUANTITY",
      message: `Quantity must be positive for ${params.type === "add" ? "stock additions" : "sales"}.`,
    };
  }

  if (!hasValidPrecision(Math.abs(params.quantity), product.unit)) {
    return {
      ok: false,
      code: "INVALID_PRECISION",
      message: isDiscreteUnit(product.unit)
        ? `Unit "${product.unit}" requires an integer quantity.`
        : `Unit "${product.unit}" supports at most 3 decimal places.`,
    };
  }

  const trimmedReason = params.reason.trim();
  if (params.type === "adjust" && trimmedReason.length < 3) {
    return {
      ok: false,
      code: "REASON_REQUIRED",
      message:
        "Please provide a reason (at least 3 characters) for a stock adjustment.",
    };
  }

  if (
    params.type === "sale" &&
    getExpiryStatus(product.expiryDate, todayStr) === "expired"
  ) {
    return {
      ok: false,
      code: "EXPIRED_PRODUCT",
      message: `"${product.name}" expired on ${product.expiryDate} and cannot be sold. Use Adjust Stock to record disposal.`,
    };
  }

  const quantityDelta =
    params.type === "sale" ? -Math.abs(params.quantity) : params.quantity;
  const newStock = Math.round((product.currentStock + quantityDelta) * 1000) / 1000;

  if (newStock < 0) {
    return {
      ok: false,
      code: "INSUFFICIENT_STOCK",
      message: `Insufficient stock for "${product.name}". Available: ${product.currentStock} ${product.unit}.`,
    };
  }

  const updatedProduct: Product = {
    ...product,
    currentStock: newStock,
    updatedAt: nowIso,
  };

  const operation: StockOperation = {
    id: `op_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    productId: product.id,
    productName: product.name,
    productSku: product.sku,
    unit: product.unit,
    type: params.type,
    quantityDelta,
    previousStock: product.currentStock,
    newStock,
    reason:
      trimmedReason ||
      (params.type === "add"
        ? "Stock received"
        : params.type === "sale"
          ? "Store sale"
          : "Manual adjustment"),
    idempotencyKey: params.idempotencyKey,
    createdAt: nowIso,
  };

  const nextProducts = [...products];
  nextProducts[productIndex] = updatedProduct;

  return {
    ok: true,
    duplicate: false,
    products: nextProducts,
    operations: [operation, ...operations],
    operation,
  };
}

/** Creates a new store product while enforcing SKU uniqueness and logging opening stock. */
export function createProductRecord(
  products: Product[],
  operations: StockOperation[],
  input: ProductInput,
  nowIso: string = new Date().toISOString()
): ProductMutationResult {
  const duplicateSku = products.some(
    (p) => p.sku.toLowerCase() === input.sku.toLowerCase()
  );
  if (duplicateSku) {
    return {
      ok: false,
      code: "DUPLICATE_SKU",
      message: `SKU "${input.sku}" already exists.`,
      fieldErrors: { sku: "SKU must be unique within the store." },
    };
  }

  const newProduct: Product = {
    id: `prod_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    ...input,
    expiryDate: input.expiryDate ?? null,
    updatedAt: nowIso,
  };

  let nextOperations = operations;
  if (newProduct.currentStock > 0) {
    const openingOp: StockOperation = {
      id: `op_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      productId: newProduct.id,
      productName: newProduct.name,
      productSku: newProduct.sku,
      unit: newProduct.unit,
      type: "add",
      quantityDelta: newProduct.currentStock,
      previousStock: 0,
      newStock: newProduct.currentStock,
      reason: "Opening stock on product creation",
      idempotencyKey: `opening_${newProduct.id}`,
      createdAt: nowIso,
    };
    nextOperations = [openingOp, ...operations];
  }

  return {
    ok: true,
    products: [newProduct, ...products],
    operations: nextOperations,
    product: newProduct,
  };
}

/** Updates an existing product and records an audit adjustment if stock changed. */
export function updateProductRecord(
  products: Product[],
  operations: StockOperation[],
  id: string,
  input: ProductInput,
  nowIso: string = new Date().toISOString()
): ProductMutationResult {
  const index = products.findIndex((p) => p.id === id);
  if (index === -1) {
    return {
      ok: false,
      code: "PRODUCT_NOT_FOUND",
      message: "Product not found.",
    };
  }

  const duplicateSku = products.some(
    (p) => p.id !== id && p.sku.toLowerCase() === input.sku.toLowerCase()
  );
  if (duplicateSku) {
    return {
      ok: false,
      code: "DUPLICATE_SKU",
      message: `SKU "${input.sku}" is already used by another product.`,
      fieldErrors: { sku: "SKU must be unique within the store." },
    };
  }

  const previous = products[index];
  const updated: Product = {
    ...previous,
    ...input,
    expiryDate: input.expiryDate ?? null,
    updatedAt: nowIso,
  };

  const nextProducts = [...products];
  nextProducts[index] = updated;

  let nextOperations = operations;
  const stockDiff =
    Math.round((updated.currentStock - previous.currentStock) * 1000) / 1000;
  if (stockDiff !== 0) {
    const op: StockOperation = {
      id: `op_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      productId: updated.id,
      productName: updated.name,
      productSku: updated.sku,
      unit: updated.unit,
      type: "adjust",
      quantityDelta: stockDiff,
      previousStock: previous.currentStock,
      newStock: updated.currentStock,
      reason: "Stock updated via Edit Product",
      idempotencyKey: `edit_${updated.id}_${nowIso}`,
      createdAt: nowIso,
    };
    nextOperations = [op, ...operations];
  }

  return {
    ok: true,
    products: nextProducts,
    operations: nextOperations,
    product: updated,
  };
}

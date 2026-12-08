import type {
  DashboardMetrics,
  ExpiryStatus,
  IntelligenceAlert,
  IntelligenceReport,
  Product,
  PurchaseOrder,
  StockOperation,
  StockOperationType,
  StockStatus,
} from "@/domain/types";
import {
  hasValidPrecision,
  isDiscreteUnit,
  type ProductInput,
  type PurchaseOrderInput,
} from "@/lib/validation/schemas";

export function getLocalDateString(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function getDaysUntilExpiry(
  expiryDate: string | null | undefined,
  todayStr: string
): number | null {
  if (!expiryDate) return null;
  const expMs = Date.parse(`${expiryDate}T00:00:00Z`);
  const todayMs = Date.parse(`${todayStr}T00:00:00Z`);
  if (Number.isNaN(expMs) || Number.isNaN(todayMs)) return null;
  return Math.round((expMs - todayMs) / (1000 * 60 * 60 * 24));
}

export function getExpiryStatus(
  expiryDate: string | null | undefined,
  todayStr: string,
  soonDays = 7
): ExpiryStatus {
  const days = getDaysUntilExpiry(expiryDate, todayStr);
  if (days === null) return "none";
  if (days < 0) return "expired";
  if (days === 0) return "expiring_today";
  if (days <= soonDays) return "expiring_soon";
  return "healthy";
}

export function getStockStatus(product: Pick<Product, "currentStock" | "reorderThreshold">): StockStatus {
  if (product.currentStock <= 0) return "out_of_stock";
  if (product.currentStock <= product.reorderThreshold) return "low_stock";
  return "healthy";
}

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
      message: "Please provide a reason (at least 3 characters) for a stock adjustment.",
    };
  }

  if (params.type === "sale" && getExpiryStatus(product.expiryDate, todayStr) === "expired") {
    return {
      ok: false,
      code: "EXPIRED_PRODUCT",
      message: `"${product.name}" expired on ${product.expiryDate} and cannot be sold. Use Adjust Stock to record disposal.`,
    };
  }

  const quantityDelta =
    params.type === "sale" ? -Math.abs(params.quantity) : params.quantity;
  const nextStockRaw = product.currentStock + quantityDelta;
  const newStock = Math.round(nextStockRaw * 1000) / 1000;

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

export function computeDashboardMetrics(
  products: Product[],
  todayStr: string
): DashboardMetrics {
  let totalStockQuantity = 0;
  let totalInventoryValue = 0;
  let lowStockCount = 0;
  let outOfStockCount = 0;
  let expiringSoonCount = 0;
  let expiringTodayCount = 0;
  let expiredCount = 0;

  for (const p of products) {
    totalStockQuantity += p.currentStock;
    totalInventoryValue += p.currentStock * p.purchaseCost;

    const stockStatus = getStockStatus(p);
    if (stockStatus === "out_of_stock") outOfStockCount += 1;
    else if (stockStatus === "low_stock") lowStockCount += 1;

    const expStatus = getExpiryStatus(p.expiryDate, todayStr);
    if (expStatus === "expired") expiredCount += 1;
    else if (expStatus === "expiring_today") expiringTodayCount += 1;
    else if (expStatus === "expiring_soon") expiringSoonCount += 1;
  }

  return {
    totalProducts: products.length,
    totalStockQuantity: Math.round(totalStockQuantity * 1000) / 1000,
    totalInventoryValue: Math.round(totalInventoryValue * 100) / 100,
    lowStockCount,
    outOfStockCount,
    expiringSoonCount,
    expiringTodayCount,
    expiredCount,
  };
}

export function computeIntelligenceReport(
  products: Product[],
  operations: StockOperation[],
  todayStr: string
): IntelligenceReport {
  const lowStockAlerts: IntelligenceAlert[] = [];
  const expiryAlerts: IntelligenceAlert[] = [];
  const overstockAlerts: IntelligenceAlert[] = [];

  for (const p of products) {
    const stockStatus = getStockStatus(p);
    if (stockStatus === "out_of_stock") {
      lowStockAlerts.push({
        id: `low_${p.id}`,
        productId: p.id,
        productName: p.name,
        productSku: p.sku,
        category: "low_stock",
        severity: "critical",
        title: "Out of stock",
        explanation: `Current stock is 0 ${p.unit} (reorder threshold: ${p.reorderThreshold} ${p.unit}). Replenish immediately.`,
      });
    } else if (stockStatus === "low_stock") {
      lowStockAlerts.push({
        id: `low_${p.id}`,
        productId: p.id,
        productName: p.name,
        productSku: p.sku,
        category: "low_stock",
        severity: "warning",
        title: "Low stock — reorder needed",
        explanation: `Current stock (${p.currentStock} ${p.unit}) is at or below reorder threshold (${p.reorderThreshold} ${p.unit}).`,
      });
    }

    const expStatus = getExpiryStatus(p.expiryDate, todayStr);
    const days = getDaysUntilExpiry(p.expiryDate, todayStr);
    if (expStatus === "expired") {
      expiryAlerts.push({
        id: `exp_${p.id}`,
        productId: p.id,
        productName: p.name,
        productSku: p.sku,
        category: "expiry",
        severity: "critical",
        title: "Expired — do not sell",
        explanation: `Expired on ${p.expiryDate} (${Math.abs(days ?? 0)} day(s) ago). ${p.currentStock} ${p.unit} remaining; remove from shelf via Adjust Stock.`,
      });
    } else if (expStatus === "expiring_today") {
      expiryAlerts.push({
        id: `exp_${p.id}`,
        productId: p.id,
        productName: p.name,
        productSku: p.sku,
        category: "expiry",
        severity: "critical",
        title: "Expires today — urgent",
        explanation: `Expires today (${p.expiryDate}). Sellable today only; prioritize clearance for ${p.currentStock} ${p.unit}.`,
      });
    } else if (expStatus === "expiring_soon") {
      expiryAlerts.push({
        id: `exp_${p.id}`,
        productId: p.id,
        productName: p.name,
        productSku: p.sku,
        category: "expiry",
        severity: "warning",
        title: `Expires in ${days} day(s)`,
        explanation: `Expiry date is ${p.expiryDate}. Monitor ${p.currentStock} ${p.unit} to avoid waste.`,
      });
    }
  }

  // Overstock intelligence requires at least 7 distinct days of recorded sales history
  const saleOps = operations.filter((op) => op.type === "sale");
  const distinctSaleDays = new Set(saleOps.map((op) => op.createdAt.slice(0, 10)));
  const hasSufficientSalesData = distinctSaleDays.size >= 7;

  if (hasSufficientSalesData) {
    const soldByProduct = new Map<string, number>();
    for (const op of saleOps) {
      soldByProduct.set(
        op.productId,
        (soldByProduct.get(op.productId) ?? 0) + Math.abs(op.quantityDelta)
      );
    }
    const daySpan = Math.max(distinctSaleDays.size, 7);

    for (const p of products) {
      if (p.currentStock <= 0) continue;
      const totalSold = soldByProduct.get(p.id) ?? 0;
      const avgDaily = totalSold / daySpan;
      if (avgDaily > 0) {
        const daysOfSupply = p.currentStock / avgDaily;
        if (daysOfSupply > 45) {
          overstockAlerts.push({
            id: `over_${p.id}`,
            productId: p.id,
            productName: p.name,
            productSku: p.sku,
            category: "overstock",
            severity: "info",
            title: "Potential overstock",
            explanation: `Estimated ${Math.round(daysOfSupply)} days of supply (> 45-day threshold) based on ${avgDaily.toFixed(2)} ${p.unit}/day observed across ${distinctSaleDays.size} sale day(s).`,
          });
        }
      }
    }
  }

  const salesDataMessage = hasSufficientSalesData
    ? `Overstock checks active using ${distinctSaleDays.size} day(s) of recorded sales.`
    : `Insufficient data for demand-based overstock forecasting (${distinctSaleDays.size}/7 distinct sales days recorded). Displaying deterministic threshold and expiry alerts only.`;

  return {
    lowStockAlerts,
    expiryAlerts,
    overstockAlerts,
    hasSufficientSalesData,
    salesDataMessage,
  };
}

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

/**
 * Escapes CSV cells against RFC 4180 quoting and spreadsheet formula injection.
 */
export function escapeCsvCell(value: string | number | null | undefined): string {
  const raw = value === null || value === undefined ? "" : String(value);
  const neutralized = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\n\r]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

export function productsToCsv(products: Product[], todayStr: string): string {
  const header = [
    "SKU",
    "Name",
    "Category",
    "Unit",
    "Current Stock",
    "Reorder Threshold",
    "Stock Status",
    "Purchase Cost",
    "Selling Price",
    "Expiry Date",
    "Expiry Status",
  ].join(",");

  const rows = products.map((p) =>
    [
      p.sku,
      p.name,
      p.category,
      p.unit,
      p.currentStock,
      p.reorderThreshold,
      getStockStatus(p),
      p.purchaseCost.toFixed(2),
      p.sellingPrice.toFixed(2),
      p.expiryDate ?? "",
      getExpiryStatus(p.expiryDate, todayStr),
    ]
      .map(escapeCsvCell)
      .join(",")
  );

  return [header, ...rows].join("\n");
}

export function operationsToCsv(operations: StockOperation[]): string {
  const header = [
    "Timestamp",
    "SKU",
    "Product",
    "Type",
    "Delta",
    "Unit",
    "Previous Stock",
    "New Stock",
    "Reason",
  ].join(",");

  const rows = operations.map((op) =>
    [
      op.createdAt,
      op.productSku,
      op.productName,
      op.type,
      op.quantityDelta,
      op.unit,
      op.previousStock,
      op.newStock,
      op.reason,
    ]
      .map(escapeCsvCell)
      .join(",")
  );

  return [header, ...rows].join("\n");
}

export type PurchaseOrderResult =
  | {
      ok: true;
      duplicate?: boolean;
      products: Product[];
      operations: StockOperation[];
      purchaseOrders: PurchaseOrder[];
      purchaseOrder: PurchaseOrder;
    }
  | {
      ok: false;
      code:
        | "PRODUCT_NOT_FOUND"
        | "INVALID_PRECISION"
        | "PO_NOT_FOUND"
        | "INVALID_TRANSITION";
      message: string;
      fieldErrors?: Record<string, string>;
    };

export function createPurchaseOrderRecord(
  products: Product[],
  operations: StockOperation[],
  purchaseOrders: PurchaseOrder[],
  input: PurchaseOrderInput,
  nowIso: string = new Date().toISOString()
): PurchaseOrderResult {
  const product = products.find((p) => p.id === input.productId);
  if (!product) {
    return {
      ok: false,
      code: "PRODUCT_NOT_FOUND",
      message: "Selected product was not found.",
    };
  }

  if (!hasValidPrecision(input.quantityOrdered, product.unit)) {
    return {
      ok: false,
      code: "INVALID_PRECISION",
      message: isDiscreteUnit(product.unit)
        ? `Unit "${product.unit}" requires an integer order quantity.`
        : `Unit "${product.unit}" supports at most 3 decimal places.`,
      fieldErrors: {
        quantityOrdered: isDiscreteUnit(product.unit)
          ? `Discrete unit "${product.unit}" requires an integer.`
          : `Measured unit "${product.unit}" supports at most 3 decimal places.`,
      },
    };
  }

  const po: PurchaseOrder = {
    id: `po_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    poNumber: `PO-${String(purchaseOrders.length + 101).padStart(4, "0")}`,
    supplierName: input.supplierName.trim(),
    productId: product.id,
    productName: product.name,
    productSku: product.sku,
    unit: product.unit,
    quantityOrdered: input.quantityOrdered,
    unitCost: input.unitCost,
    status: "draft",
    expectedDeliveryDate: input.expectedDeliveryDate,
    receiptIdempotencyKey: null,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  return {
    ok: true,
    products,
    operations,
    purchaseOrders: [po, ...purchaseOrders],
    purchaseOrder: po,
  };
}

export function transitionPurchaseOrderStatus(
  products: Product[],
  operations: StockOperation[],
  purchaseOrders: PurchaseOrder[],
  poId: string,
  nextStatus: "ordered" | "cancelled",
  nowIso: string = new Date().toISOString()
): PurchaseOrderResult {
  const index = purchaseOrders.findIndex((p) => p.id === poId);
  if (index === -1) {
    return { ok: false, code: "PO_NOT_FOUND", message: "Purchase order not found." };
  }

  const po = purchaseOrders[index];
  if (po.status === "received" || po.status === "cancelled") {
    return {
      ok: false,
      code: "INVALID_TRANSITION",
      message: `Cannot change status of a ${po.status} purchase order.`,
    };
  }
  if (nextStatus === "ordered" && po.status !== "draft") {
    return {
      ok: false,
      code: "INVALID_TRANSITION",
      message: "Only draft purchase orders can be marked as ordered.",
    };
  }

  const updated: PurchaseOrder = {
    ...po,
    status: nextStatus,
    updatedAt: nowIso,
  };
  const nextOrders = [...purchaseOrders];
  nextOrders[index] = updated;

  return {
    ok: true,
    products,
    operations,
    purchaseOrders: nextOrders,
    purchaseOrder: updated,
  };
}

export function receivePurchaseOrderRecord(
  products: Product[],
  operations: StockOperation[],
  purchaseOrders: PurchaseOrder[],
  poId: string,
  idempotencyKey: string,
  nowIso: string = new Date().toISOString()
): PurchaseOrderResult {
  const index = purchaseOrders.findIndex((p) => p.id === poId);
  if (index === -1) {
    return { ok: false, code: "PO_NOT_FOUND", message: "Purchase order not found." };
  }

  const po = purchaseOrders[index];
  if (po.receiptIdempotencyKey === idempotencyKey) {
    return {
      ok: true,
      duplicate: true,
      products,
      operations,
      purchaseOrders,
      purchaseOrder: po,
    };
  }

  if (po.status !== "ordered") {
    return {
      ok: false,
      code: "INVALID_TRANSITION",
      message: `Only ordered purchase orders can be received (current status: ${po.status}).`,
    };
  }

  const stockRes = applyStockOperation(products, operations, {
    productId: po.productId,
    type: "add",
    quantity: po.quantityOrdered,
    reason: `Received ${po.poNumber} from ${po.supplierName}`,
    idempotencyKey: `po_receipt_${po.id}_${idempotencyKey}`,
    nowIso,
  });

  if (!stockRes.ok) {
    return {
      ok: false,
      code: "PRODUCT_NOT_FOUND",
      message: stockRes.message,
    };
  }

  const updatedPo: PurchaseOrder = {
    ...po,
    status: "received",
    receiptIdempotencyKey: idempotencyKey,
    updatedAt: nowIso,
  };
  const nextOrders = [...purchaseOrders];
  nextOrders[index] = updatedPo;

  return {
    ok: true,
    duplicate: false,
    products: stockRes.products,
    operations: stockRes.operations,
    purchaseOrders: nextOrders,
    purchaseOrder: updatedPo,
  };
}

import type {
  Product,
  PurchaseOrder,
  StockOperation,
} from "@/domain/types";
import {
  hasValidPrecision,
  isDiscreteUnit,
  type PurchaseOrderInput,
} from "@/lib/validation/schemas";
import { applyStockOperation } from "@/domain/inventory/operations";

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

/** Creates a draft purchase order after verifying product existence and unit precision. */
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

/** Transitions a purchase order to ordered or cancelled while blocking invalid states. */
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

/** Receives an ordered purchase order atomically with idempotency protection. */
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

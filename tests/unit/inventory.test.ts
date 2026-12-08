import { describe, expect, it } from "vitest";
import type { Product, StockOperation } from "@/domain/types";
import {
  applyStockOperation,
  computeDashboardMetrics,
  computeIntelligenceReport,
  createProductRecord,
  createPurchaseOrderRecord,
  escapeCsvCell,
  getExpiryStatus,
  getStockStatus,
  productsToCsv,
  receivePurchaseOrderRecord,
  transitionPurchaseOrderStatus,
  updateProductRecord,
} from "@/domain/inventory/calculations";
import { parseDemoStatePayload } from "@/lib/demo/storage";
import { productInputSchema } from "@/lib/validation/schemas";

const TODAY = "2026-12-08";

function makeProduct(overrides: Partial<Product> = {}): Product {
  return {
    id: "p1",
    name: "Whole Milk 500ml",
    sku: "DAIRY-001",
    category: "Dairy",
    unit: "bottle",
    sellingPrice: 32,
    purchaseCost: 25,
    currentStock: 10,
    reorderThreshold: 5,
    expiryDate: "2026-12-20",
    updatedAt: "2026-12-08T00:00:00Z",
    ...overrides,
  };
}

describe("Product validation", () => {
  it("accepts valid discrete integer product", () => {
    const res = productInputSchema.safeParse({
      name: "Whole Milk",
      sku: "MILK-01",
      category: "Dairy",
      unit: "bottle",
      sellingPrice: 32,
      purchaseCost: 25,
      currentStock: 10,
      reorderThreshold: 5,
      expiryDate: "2026-12-20",
    });
    expect(res.success).toBe(true);
  });

  it("rejects fractional quantity for discrete unit", () => {
    const res = productInputSchema.safeParse({
      name: "Whole Milk",
      sku: "MILK-01",
      category: "Dairy",
      unit: "bottle",
      sellingPrice: 32,
      purchaseCost: 25,
      currentStock: 1.5,
      reorderThreshold: 5,
    });
    expect(res.success).toBe(false);
  });

  it("accepts up to 3 decimals for measured unit kg", () => {
    const res = productInputSchema.safeParse({
      name: "Basmati Rice",
      sku: "RICE-01",
      category: "Staples",
      unit: "kg",
      sellingPrice: 120,
      purchaseCost: 90,
      currentStock: 12.375,
      reorderThreshold: 5,
    });
    expect(res.success).toBe(true);
  });

  it("rejects negative stock or price", () => {
    const res = productInputSchema.safeParse({
      name: "Basmati Rice",
      sku: "RICE-01",
      category: "Staples",
      unit: "kg",
      sellingPrice: -10,
      purchaseCost: 90,
      currentStock: -1,
      reorderThreshold: 5,
    });
    expect(res.success).toBe(false);
  });
});

describe("Stock operations", () => {
  it("adds stock and records movement", () => {
    const products = [makeProduct({ currentStock: 10 })];
    const res = applyStockOperation(products, [], {
      productId: "p1",
      type: "add",
      quantity: 5,
      reason: "Delivery",
      idempotencyKey: "k1",
      todayStr: TODAY,
    });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.products[0].currentStock).toBe(15);
      expect(res.operations).toHaveLength(1);
      expect(res.operations[0].quantityDelta).toBe(5);
    }
  });

  it("deducts stock on sale", () => {
    const products = [makeProduct({ currentStock: 10 })];
    const res = applyStockOperation(products, [], {
      productId: "p1",
      type: "sale",
      quantity: 4,
      reason: "Counter sale",
      idempotencyKey: "k2",
      todayStr: TODAY,
    });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.products[0].currentStock).toBe(6);
      expect(res.operations[0].quantityDelta).toBe(-4);
    }
  });

  it("prevents negative stock on sale", () => {
    const products = [makeProduct({ currentStock: 3 })];
    const res = applyStockOperation(products, [], {
      productId: "p1",
      type: "sale",
      quantity: 5,
      reason: "Counter sale",
      idempotencyKey: "k3",
      todayStr: TODAY,
    });
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.code).toBe("INSUFFICIENT_STOCK");
    }
  });

  it("blocks selling expired products", () => {
    const products = [makeProduct({ expiryDate: "2026-12-07" })];
    const res = applyStockOperation(products, [], {
      productId: "p1",
      type: "sale",
      quantity: 1,
      reason: "Counter sale",
      idempotencyKey: "k4",
      todayStr: TODAY,
    });
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.code).toBe("EXPIRED_PRODUCT");
    }
  });

  it("allows selling product expiring today", () => {
    const products = [makeProduct({ expiryDate: TODAY, currentStock: 5 })];
    const res = applyStockOperation(products, [], {
      productId: "p1",
      type: "sale",
      quantity: 2,
      reason: "Clearance",
      idempotencyKey: "k5",
      todayStr: TODAY,
    });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.products[0].currentStock).toBe(3);
    }
  });

  it("deduplicates repeated idempotencyKey without double-deducting", () => {
    const products = [makeProduct({ currentStock: 10 })];
    const first = applyStockOperation(products, [], {
      productId: "p1",
      type: "sale",
      quantity: 3,
      reason: "Sale",
      idempotencyKey: "dup-key",
      todayStr: TODAY,
    });
    expect(first.ok).toBe(true);
    if (!first.ok) return;

    const second = applyStockOperation(first.products, first.operations, {
      productId: "p1",
      type: "sale",
      quantity: 3,
      reason: "Sale",
      idempotencyKey: "dup-key",
      todayStr: TODAY,
    });
    expect(second.ok).toBe(true);
    if (second.ok) {
      expect(second.duplicate).toBe(true);
      expect(second.products[0].currentStock).toBe(7);
      expect(second.operations).toHaveLength(1);
    }
  });

  it("requires a reason for stock adjustment", () => {
    const products = [makeProduct({ currentStock: 10 })];
    const res = applyStockOperation(products, [], {
      productId: "p1",
      type: "adjust",
      quantity: -2,
      reason: "",
      idempotencyKey: "adj-1",
      todayStr: TODAY,
    });
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.code).toBe("REASON_REQUIRED");
    }
  });
});

describe("Status, dashboard metrics, and intelligence", () => {
  it("computes expiry and stock statuses accurately", () => {
    expect(getExpiryStatus("2026-12-07", TODAY)).toBe("expired");
    expect(getExpiryStatus(TODAY, TODAY)).toBe("expiring_today");
    expect(getExpiryStatus("2026-12-11", TODAY)).toBe("expiring_soon");
    expect(getExpiryStatus("2026-12-30", TODAY)).toBe("healthy");
    expect(getExpiryStatus(null, TODAY)).toBe("none");

    expect(getStockStatus(makeProduct({ currentStock: 0 }))).toBe("out_of_stock");
    expect(getStockStatus(makeProduct({ currentStock: 5, reorderThreshold: 5 }))).toBe("low_stock");
    expect(getStockStatus(makeProduct({ currentStock: 6, reorderThreshold: 5 }))).toBe("healthy");
  });

  it("computes dashboard metrics and honest insufficient-data message", () => {
    const products = [
      makeProduct({ id: "a", currentStock: 2, reorderThreshold: 5, expiryDate: "2026-12-07" }),
      makeProduct({ id: "b", currentStock: 0, reorderThreshold: 5, expiryDate: TODAY }),
      makeProduct({ id: "c", currentStock: 20, reorderThreshold: 5, expiryDate: "2026-12-30" }),
    ];

    const metrics = computeDashboardMetrics(products, TODAY);
    expect(metrics.totalProducts).toBe(3);
    expect(metrics.totalStockQuantity).toBe(22);
    expect(metrics.lowStockCount).toBe(1);
    expect(metrics.outOfStockCount).toBe(1);
    expect(metrics.expiredCount).toBe(1);
    expect(metrics.expiringTodayCount).toBe(1);

    const ops: StockOperation[] = [];
    const report = computeIntelligenceReport(products, ops, TODAY);
    expect(report.hasSufficientSalesData).toBe(false);
    expect(report.overstockAlerts).toHaveLength(0);
    expect(report.salesDataMessage).toContain("Insufficient data");
    expect(report.lowStockAlerts).toHaveLength(2);
    expect(report.expiryAlerts).toHaveLength(2);
  });

  it("flags overstock only when >= 7 distinct sales days exist", () => {
    const products = [
      makeProduct({ id: "slow", currentStock: 500, reorderThreshold: 5, expiryDate: null }),
    ];
    const ops: StockOperation[] = Array.from({ length: 7 }, (_, i) => ({
      id: `op-${i}`,
      productId: "slow",
      productName: "Whole Milk 500ml",
      productSku: "DAIRY-001",
      unit: "bottle",
      type: "sale",
      quantityDelta: -1,
      previousStock: 507 - i,
      newStock: 506 - i,
      reason: "Sale",
      idempotencyKey: `k-${i}`,
      createdAt: `2026-12-0${i + 1}T10:00:00Z`,
    }));

    const report = computeIntelligenceReport(products, ops, TODAY);
    expect(report.hasSufficientSalesData).toBe(true);
    expect(report.overstockAlerts).toHaveLength(1);
    expect(report.overstockAlerts[0].title).toBe("Potential overstock");
  });
});

describe("Additional validation & storage hardening", () => {
  it("rejects >3 decimal places for measured unit kg", () => {
    const res = productInputSchema.safeParse({
      name: "Basmati Rice",
      sku: "RICE-01",
      category: "Staples",
      unit: "kg",
      sellingPrice: 120,
      purchaseCost: 90,
      currentStock: 1.2345,
      reorderThreshold: 5,
    });
    expect(res.success).toBe(false);
  });

  it("rejects invalid SKU characters and malformed expiry date", () => {
    const res = productInputSchema.safeParse({
      name: "Bad Product",
      sku: "BAD SKU!",
      category: "Dairy",
      unit: "piece",
      sellingPrice: 10,
      purchaseCost: 5,
      currentStock: 1,
      reorderThreshold: 1,
      expiryDate: "12/08/2026",
    });
    expect(res.success).toBe(false);
  });

  it("rejects negative stock on stock adjustment", () => {
    const products = [makeProduct({ currentStock: 2 })];
    const res = applyStockOperation(products, [], {
      productId: "p1",
      type: "adjust",
      quantity: -5,
      reason: "Damaged stock",
      idempotencyKey: "adj-neg",
      todayStr: TODAY,
    });
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.code).toBe("INSUFFICIENT_STOCK");
    }
  });

  it("rejects malformed or negative localStorage demo payloads", () => {
    expect(parseDemoStatePayload([{ id: "1", currentStock: -5 }], [])).toBeNull();
    expect(parseDemoStatePayload("not-an-array", [])).toBeNull();
  });

  it("creates and updates products while enforcing unique SKUs", () => {
    const created = createProductRecord([], [], {
      name: "Oat Milk 1L",
      sku: "DAIRY-099",
      category: "Dairy",
      unit: "bottle",
      sellingPrice: 140,
      purchaseCost: 95,
      currentStock: 10,
      reorderThreshold: 4,
      expiryDate: "2026-12-30",
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    expect(created.operations).toHaveLength(1);

    const dup = createProductRecord(created.products, created.operations, {
      name: "Duplicate SKU",
      sku: "dairy-099",
      category: "Dairy",
      unit: "bottle",
      sellingPrice: 100,
      purchaseCost: 80,
      currentStock: 5,
      reorderThreshold: 2,
      expiryDate: null,
    });
    expect(dup.ok).toBe(false);

    const updated = updateProductRecord(
      created.products,
      created.operations,
      created.product.id,
      {
        name: "Oat Milk 1L",
        sku: "DAIRY-099",
        category: "Dairy",
        unit: "bottle",
        sellingPrice: 145,
        purchaseCost: 95,
        currentStock: 12,
        reorderThreshold: 4,
        expiryDate: "2026-12-30",
      }
    );
    expect(updated.ok).toBe(true);
    if (updated.ok) {
      expect(updated.products[0].currentStock).toBe(12);
      expect(updated.operations).toHaveLength(2);
    }
  });

  it("neutralizes spreadsheet formula injection in CSV exports", () => {
    expect(escapeCsvCell("=CMD('calc')")).toBe("'=CMD('calc')");
    expect(escapeCsvCell("+SUM(A1:A2)")).toBe("'+SUM(A1:A2)");
    expect(escapeCsvCell("-1+1")).toBe("'-1+1");
    expect(escapeCsvCell("@evil")).toBe("'@evil");

    const csv = productsToCsv([makeProduct({ name: '=HYPERLINK("x")' })], TODAY);
    expect(csv).toContain("'=HYPERLINK(\"\"x\"\")");
  });
});

describe("Purchase order lifecycle & receiving", () => {
  it("creates draft PO, marks ordered, receives stock once, and blocks invalid transitions", () => {
    const products = [makeProduct({ id: "p1", currentStock: 5, unit: "bottle" })];

    const created = createPurchaseOrderRecord(products, [], [], {
      supplierName: "Fresh Dairy Co",
      productId: "p1",
      quantityOrdered: 12,
      unitCost: 24,
      expectedDeliveryDate: "2026-12-12",
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    expect(created.purchaseOrder.status).toBe("draft");

    // Cannot receive a draft PO
    const premature = receivePurchaseOrderRecord(
      created.products,
      created.operations,
      created.purchaseOrders,
      created.purchaseOrder.id,
      "rec-1"
    );
    expect(premature.ok).toBe(false);

    const ordered = transitionPurchaseOrderStatus(
      created.products,
      created.operations,
      created.purchaseOrders,
      created.purchaseOrder.id,
      "ordered"
    );
    expect(ordered.ok).toBe(true);
    if (!ordered.ok) return;

    const received = receivePurchaseOrderRecord(
      ordered.products,
      ordered.operations,
      ordered.purchaseOrders,
      ordered.purchaseOrder.id,
      "rec-1"
    );
    expect(received.ok).toBe(true);
    if (!received.ok) return;
    expect(received.products[0].currentStock).toBe(17);
    expect(received.purchaseOrder.status).toBe("received");
    expect(received.operations).toHaveLength(1);

    // Duplicate receipt idempotency check
    const dup = receivePurchaseOrderRecord(
      received.products,
      received.operations,
      received.purchaseOrders,
      received.purchaseOrder.id,
      "rec-1"
    );
    expect(dup.ok).toBe(true);
    if (dup.ok) {
      expect(dup.duplicate).toBe(true);
      expect(dup.products[0].currentStock).toBe(17);
    }
  });

  it("rejects fractional PO quantity for discrete unit", () => {
    const products = [makeProduct({ id: "p1", unit: "bottle" })];
    const res = createPurchaseOrderRecord(products, [], [], {
      supplierName: "Fresh Dairy Co",
      productId: "p1",
      quantityOrdered: 2.5,
      unitCost: 24,
      expectedDeliveryDate: "2026-12-12",
    });
    expect(res.ok).toBe(false);
  });

  it("cancels draft/ordered POs and blocks cancelling a received PO", () => {
    const products = [makeProduct({ id: "p1", currentStock: 5, unit: "bottle" })];
    const created = createPurchaseOrderRecord(products, [], [], {
      supplierName: "Fresh Dairy Co",
      productId: "p1",
      quantityOrdered: 5,
      unitCost: 24,
      expectedDeliveryDate: "2026-12-12",
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;

    const cancelled = transitionPurchaseOrderStatus(
      created.products,
      created.operations,
      created.purchaseOrders,
      created.purchaseOrder.id,
      "cancelled"
    );
    expect(cancelled.ok).toBe(true);
    if (!cancelled.ok) return;
    expect(cancelled.purchaseOrder.status).toBe("cancelled");

    // Cannot mark a cancelled PO as ordered
    const reorder = transitionPurchaseOrderStatus(
      cancelled.products,
      cancelled.operations,
      cancelled.purchaseOrders,
      cancelled.purchaseOrder.id,
      "ordered"
    );
    expect(reorder.ok).toBe(false);
  });

  it("includes deterministic suggested reorder quantity and estimated cost on low-stock alerts", () => {
    const products = [
      makeProduct({
        id: "low-1",
        currentStock: 4,
        reorderThreshold: 10,
        purchaseCost: 25,
        expiryDate: null,
      }),
    ];
    const report = computeIntelligenceReport(products, [], TODAY);
    expect(report.lowStockAlerts).toHaveLength(1);
    expect(report.lowStockAlerts[0].explanation).toContain("Suggested reorder: 16 bottle");
    expect(report.lowStockAlerts[0].explanation).toContain("est. ₹400.00");
  });

  it("does not flag overstock when only 6 distinct sales days exist (boundary)", () => {
    const products = [
      makeProduct({ id: "slow", currentStock: 500, reorderThreshold: 5, expiryDate: null }),
    ];
    const ops: StockOperation[] = Array.from({ length: 6 }, (_, i) => ({
      id: `op-${i}`,
      productId: "slow",
      productName: "Whole Milk 500ml",
      productSku: "DAIRY-001",
      unit: "bottle",
      type: "sale",
      quantityDelta: -1,
      previousStock: 506 - i,
      newStock: 505 - i,
      reason: "Sale",
      idempotencyKey: `k-b-${i}`,
      createdAt: `2026-12-0${i + 1}T10:00:00Z`,
    }));

    const report = computeIntelligenceReport(products, ops, TODAY);
    expect(report.hasSufficientSalesData).toBe(false);
    expect(report.overstockAlerts).toHaveLength(0);
  });
});

import type {
  DashboardMetrics,
  IntelligenceAlert,
  IntelligenceReport,
  Product,
  StockOperation,
} from "@/domain/types";
import {
  getDaysUntilExpiry,
  getExpiryStatus,
  getStockStatus,
} from "@/domain/inventory/status";

/** Computes single-pass O(n) dashboard inventory and expiry metrics. */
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

/**
 * Generates deterministic low-stock, expiry, and data-gated overstock alerts
 * in O(n + m) time using single-pass indexing.
 */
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
    if (stockStatus === "out_of_stock" || stockStatus === "low_stock") {
      const targetStock = Math.max(1, Math.ceil(p.reorderThreshold * 2));
      const suggestedQty = Math.max(1, Math.ceil(targetStock - p.currentStock));
      const estCost = suggestedQty * p.purchaseCost;
      const isOut = stockStatus === "out_of_stock";

      lowStockAlerts.push({
        id: `low_${p.id}`,
        productId: p.id,
        productName: p.name,
        productSku: p.sku,
        category: "low_stock",
        severity: isOut ? "critical" : "warning",
        title: isOut ? "Out of stock" : "Low stock — reorder needed",
        explanation: isOut
          ? `Current stock is 0 ${p.unit} (reorder threshold: ${p.reorderThreshold} ${p.unit}). Suggested reorder: ${suggestedQty} ${p.unit} (est. ₹${estCost.toFixed(2)}).`
          : `Current stock (${p.currentStock} ${p.unit}) is at or below reorder threshold (${p.reorderThreshold} ${p.unit}). Suggested reorder: ${suggestedQty} ${p.unit} (est. ₹${estCost.toFixed(2)}).`,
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

  const distinctSaleDays = new Set<string>();
  const soldByProduct = new Map<string, number>();

  for (const op of operations) {
    if (op.type !== "sale") continue;
    distinctSaleDays.add(op.createdAt.slice(0, 10));
    soldByProduct.set(
      op.productId,
      (soldByProduct.get(op.productId) ?? 0) + Math.abs(op.quantityDelta)
    );
  }

  const hasSufficientSalesData = distinctSaleDays.size >= 7;
  if (hasSufficientSalesData) {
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

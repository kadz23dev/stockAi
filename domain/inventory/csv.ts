import type { Product, StockOperation } from "@/domain/types";
import { getExpiryStatus, getStockStatus } from "@/domain/inventory/status";

/** Escapes CSV cells against RFC 4180 quoting and spreadsheet formula injection. */
export function escapeCsvCell(value: string | number | null | undefined): string {
  const raw = value === null || value === undefined ? "" : String(value);
  const neutralized = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\n\r]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

/** Serializes filtered inventory products into a formula-safe CSV string. */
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

/** Serializes stock operations audit history into a formula-safe CSV string. */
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

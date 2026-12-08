import type { ExpiryStatus, Product, StockStatus } from "@/domain/types";

/** Returns the local calendar date formatted as YYYY-MM-DD. */
export function getLocalDateString(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/** Computes whole calendar days from todayStr until expiryDate, or null if unset/invalid. */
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

/** Classifies a product's expiry state relative to todayStr. */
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

/** Classifies a product's stock level against its configured reorder threshold. */
export function getStockStatus(
  product: Pick<Product, "currentStock" | "reorderThreshold">
): StockStatus {
  if (product.currentStock <= 0) return "out_of_stock";
  if (product.currentStock <= product.reorderThreshold) return "low_stock";
  return "healthy";
}

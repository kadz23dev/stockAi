export const DISCRETE_UNITS = ["piece", "bottle", "pack", "carton"] as const;
export const MEASURED_UNITS = ["kg", "g", "L", "ml"] as const;
export const ALL_UNITS = [...DISCRETE_UNITS, ...MEASURED_UNITS] as const;

export type DiscreteUnit = (typeof DISCRETE_UNITS)[number];
export type MeasuredUnit = (typeof MEASURED_UNITS)[number];
export type UnitType = (typeof ALL_UNITS)[number];

export type StockStatus = "healthy" | "low_stock" | "out_of_stock";
export type ExpiryStatus =
  | "none"
  | "healthy"
  | "expiring_soon"
  | "expiring_today"
  | "expired";

export type StockOperationType = "add" | "sale" | "adjust";

export interface Product {
  id: string;
  name: string;
  sku: string;
  category: string;
  unit: UnitType;
  sellingPrice: number;
  purchaseCost: number;
  currentStock: number;
  reorderThreshold: number;
  expiryDate: string | null;
  updatedAt: string;
}

export interface StockOperation {
  id: string;
  productId: string;
  productName: string;
  productSku: string;
  unit: UnitType;
  type: StockOperationType;
  quantityDelta: number;
  previousStock: number;
  newStock: number;
  reason: string;
  idempotencyKey: string;
  createdAt: string;
}

export interface DashboardMetrics {
  totalProducts: number;
  totalStockQuantity: number;
  totalInventoryValue: number;
  lowStockCount: number;
  outOfStockCount: number;
  expiringSoonCount: number;
  expiringTodayCount: number;
  expiredCount: number;
}

export interface IntelligenceAlert {
  id: string;
  productId: string;
  productName: string;
  productSku: string;
  category: "low_stock" | "expiry" | "overstock";
  severity: "critical" | "warning" | "info";
  title: string;
  explanation: string;
}

export interface IntelligenceReport {
  lowStockAlerts: IntelligenceAlert[];
  expiryAlerts: IntelligenceAlert[];
  overstockAlerts: IntelligenceAlert[];
  hasSufficientSalesData: boolean;
  salesDataMessage: string;
}

export type PurchaseOrderStatus = "draft" | "ordered" | "received" | "cancelled";

export interface PurchaseOrder {
  id: string;
  poNumber: string;
  supplierName: string;
  productId: string;
  productName: string;
  productSku: string;
  unit: UnitType;
  quantityOrdered: number;
  unitCost: number;
  status: PurchaseOrderStatus;
  expectedDeliveryDate: string;
  receiptIdempotencyKey: string | null;
  createdAt: string;
  updatedAt: string;
}

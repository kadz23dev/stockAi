export {
  getLocalDateString,
  getDaysUntilExpiry,
  getExpiryStatus,
  getStockStatus,
} from "@/domain/inventory/status";

export {
  applyStockOperation,
  createProductRecord,
  updateProductRecord,
  type StockOperationResult,
  type ProductMutationResult,
} from "@/domain/inventory/operations";

export {
  computeDashboardMetrics,
  computeIntelligenceReport,
} from "@/domain/inventory/analytics";

export {
  escapeCsvCell,
  productsToCsv,
  operationsToCsv,
} from "@/domain/inventory/csv";

export {
  createPurchaseOrderRecord,
  transitionPurchaseOrderStatus,
  receivePurchaseOrderRecord,
  type PurchaseOrderResult,
} from "@/domain/inventory/purchasing";

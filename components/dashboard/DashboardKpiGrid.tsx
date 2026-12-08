import React from "react";
import { Package, Boxes, AlertTriangle, Clock, IndianRupee } from "lucide-react";
import type { DashboardMetrics } from "@/domain/types";
import { formatCurrency } from "@/lib/utils/format";

export function DashboardKpiGrid({ metrics }: { metrics: DashboardMetrics }) {
  const expiringOrExpiredCount =
    metrics.expiringSoonCount + metrics.expiringTodayCount + metrics.expiredCount;

  return (
    <section
      aria-label="Key inventory metrics"
      className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
    >
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
        <div className="flex items-center justify-between text-slate-600 text-sm font-medium">
          <span>Total Products</span>
          <Package className="w-4 h-4 text-blue-700" aria-hidden="true" />
        </div>
        <p className="mt-2 text-3xl font-bold text-slate-900 tabular-nums">
          {metrics.totalProducts}
        </p>
        <p className="mt-1 text-xs text-slate-600 flex items-center gap-1">
          <IndianRupee className="w-3 h-3" aria-hidden="true" />
          Valuation: {formatCurrency(metrics.totalInventoryValue)}
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
        <div className="flex items-center justify-between text-slate-600 text-sm font-medium">
          <span>Total Stock Units</span>
          <Boxes className="w-4 h-4 text-emerald-700" aria-hidden="true" />
        </div>
        <p className="mt-2 text-3xl font-bold text-slate-900 tabular-nums">
          {metrics.totalStockQuantity}
        </p>
        <p className="mt-1 text-xs text-slate-600">Combined across all active SKUs</p>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
        <div className="flex items-center justify-between text-slate-600 text-sm font-medium">
          <span>Low &amp; Out of Stock</span>
          <AlertTriangle className="w-4 h-4 text-amber-600" aria-hidden="true" />
        </div>
        <p className="mt-2 text-3xl font-bold text-slate-900 tabular-nums">
          {metrics.lowStockCount + metrics.outOfStockCount}
        </p>
        <p className="mt-1 text-xs text-slate-600">
          {metrics.outOfStockCount} out of stock · {metrics.lowStockCount} low stock
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
        <div className="flex items-center justify-between text-slate-600 text-sm font-medium">
          <span>Expiry &amp; Expired</span>
          <Clock className="w-4 h-4 text-red-600" aria-hidden="true" />
        </div>
        <p className="mt-2 text-3xl font-bold text-slate-900 tabular-nums">
          {expiringOrExpiredCount}
        </p>
        <p className="mt-1 text-xs text-slate-600">
          {metrics.expiredCount} expired · {metrics.expiringTodayCount} today ·{" "}
          {metrics.expiringSoonCount} ≤7d
        </p>
      </div>
    </section>
  );
}

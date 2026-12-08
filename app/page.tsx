"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import {
  Package,
  Boxes,
  AlertTriangle,
  Clock,
  ArrowRight,
  IndianRupee,
  History,
  Sparkles,
} from "lucide-react";
import { useInventory } from "@/components/providers/InventoryProvider";
import {
  computeDashboardMetrics,
  computeIntelligenceReport,
  getLocalDateString,
} from "@/domain/inventory/calculations";

export default function DashboardPage() {
  const { products, operations, isHydrated } = useInventory();
  const todayStr = getLocalDateString();
  const metrics = useMemo(
    () => computeDashboardMetrics(products, todayStr),
    [products, todayStr]
  );
  const intelligence = useMemo(
    () => computeIntelligenceReport(products, operations, todayStr),
    [products, operations, todayStr]
  );

  if (!isHydrated) {
    return (
      <div className="space-y-6" aria-busy="true" aria-label="Loading dashboard">
        <div className="h-8 w-56 bg-slate-200 rounded animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-28 bg-white border border-slate-200 rounded-xl animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  const expiringOrExpiredCount =
    metrics.expiringSoonCount + metrics.expiringTodayCount + metrics.expiredCount;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Store Overview
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Live inventory health, expiry exposure, and recent stock movements.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/inventory"
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            Manage Inventory
          </Link>
          <Link
            href="/operations"
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-blue-700 text-white hover:bg-blue-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            Record Sale / Stock
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <section aria-label="Key inventory metrics" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
          <div className="flex items-center justify-between text-slate-600 text-sm font-medium">
            <span>Total Products</span>
            <Package className="w-4 h-4 text-blue-700" aria-hidden="true" />
          </div>
          <p className="mt-2 text-3xl font-bold text-slate-900 tabular-nums">
            {metrics.totalProducts}
          </p>
          <p className="mt-1 text-xs text-slate-500 flex items-center gap-1">
            <IndianRupee className="w-3 h-3" aria-hidden="true" />
            Valuation: ₹{metrics.totalInventoryValue.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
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
          <p className="mt-1 text-xs text-slate-500">
            Combined across all active SKUs
          </p>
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
            {metrics.expiredCount} expired · {metrics.expiringTodayCount} today · {metrics.expiringSoonCount} ≤7d
          </p>
        </div>
      </section>

      {/* Rule-Based Decision-Support Summary */}
      <section
        aria-label="Decision support assistant summary"
        className="bg-blue-50/70 border border-blue-200 rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div className="flex items-start gap-3">
          <Sparkles className="w-5 h-5 text-blue-700 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="text-xs sm:text-sm text-slate-800 space-y-1">
            <p className="font-semibold text-blue-950">
              Store Decision Assistant (Rule-Based)
            </p>
            <p>
              {metrics.outOfStockCount + metrics.lowStockCount > 0
                ? `${metrics.outOfStockCount + metrics.lowStockCount} product(s) are at or below reorder threshold. `
                : "All products are above reorder thresholds. "}
              {metrics.expiredCount > 0
                ? `${metrics.expiredCount} expired item(s) are blocked from sale—dispose via Stock Operations. `
                : ""}
              {metrics.expiringTodayCount + metrics.expiringSoonCount > 0
                ? `${metrics.expiringTodayCount + metrics.expiringSoonCount} item(s) expire within 7 days. `
                : ""}
              {!intelligence.hasSufficientSalesData
                ? "Sales history is currently insufficient (<7 days) for demand-based overstock forecasting."
                : ""}
            </p>
          </div>
        </div>
        <Link
          href="/intelligence"
          className="shrink-0 inline-flex items-center px-3.5 py-2 text-xs font-semibold rounded-lg bg-white border border-blue-300 text-blue-800 hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
        >
          Inspect Recommendations
        </Link>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Alerts Panel */}
        <section className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">
              Priority Alerts
            </h2>
            <Link
              href="/intelligence"
              className="text-xs font-medium text-blue-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
            >
              View all insights
            </Link>
          </div>

          <div className="divide-y divide-slate-100">
            {intelligence.lowStockAlerts.length === 0 &&
            intelligence.expiryAlerts.length === 0 ? (
              <div className="p-8 text-center">
                <p className="text-sm font-medium text-slate-800">
                  No urgent stock or expiry alerts
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  All products are above reorder thresholds and within safe expiry windows.
                </p>
              </div>
            ) : (
              [...intelligence.expiryAlerts, ...intelligence.lowStockAlerts]
                .slice(0, 6)
                .map((alert) => (
                  <div key={alert.id} className="p-4 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${
                            alert.severity === "critical"
                              ? "bg-red-100 text-red-900"
                              : "bg-amber-100 text-amber-950"
                          }`}
                        >
                          {alert.title}
                        </span>
                        <span className="text-sm font-medium text-slate-900 truncate">
                          {alert.productName}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 mt-1">
                        {alert.explanation}
                      </p>
                    </div>
                    <Link
                      href="/operations"
                      className="shrink-0 text-xs font-medium text-blue-700 hover:underline"
                    >
                      Act
                    </Link>
                  </div>
                ))
            )}
          </div>
        </section>

        {/* Recent Stock Activity */}
        <section className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">
              Recent Stock Activity
            </h2>
            <Link
              href="/operations"
              className="text-xs font-medium text-blue-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
            >
              Open operations
            </Link>
          </div>

          {operations.length === 0 ? (
            <div className="p-8 text-center">
              <History className="w-8 h-8 text-slate-400 mx-auto mb-2" aria-hidden="true" />
              <p className="text-sm font-medium text-slate-800">
                No stock operations recorded yet
              </p>
              <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                Record a sale, receive new stock, or make an adjustment to see real-time ledger activity here.
              </p>
              <Link
                href="/operations"
                className="mt-4 inline-flex items-center px-3.5 py-2 text-xs font-medium rounded-lg bg-blue-700 text-white hover:bg-blue-800"
              >
                Record First Operation
              </Link>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {operations.slice(0, 6).map((op) => (
                <li key={op.id} className="p-4 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">
                      {op.productName}
                    </p>
                    <p className="text-xs text-slate-500">
                      {op.type.toUpperCase()} · {op.reason}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p
                      className={`text-sm font-semibold tabular-nums ${
                        op.quantityDelta > 0 ? "text-emerald-700" : "text-red-700"
                      }`}
                    >
                      {op.quantityDelta > 0 ? `+${op.quantityDelta}` : op.quantityDelta}{" "}
                      {op.unit}
                    </p>
                    <p className="text-xs text-slate-500 tabular-nums">
                      New: {op.newStock} {op.unit}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { AlertTriangle, Clock, Info, CheckCircle2 } from "lucide-react";
import { useInventory } from "@/components/providers/InventoryProvider";
import {
  computeIntelligenceReport,
  getLocalDateString,
} from "@/domain/inventory/calculations";

export default function IntelligencePage() {
  const { products, operations, isHydrated } = useInventory();
  const todayStr = getLocalDateString();
  const report = useMemo(
    () => computeIntelligenceReport(products, operations, todayStr),
    [products, operations, todayStr]
  );

  if (!isHydrated) {
    return (
      <div className="space-y-4" aria-busy="true" aria-label="Loading intelligence">
        <div className="h-8 w-52 bg-slate-200 rounded animate-pulse" />
        <div className="h-64 bg-white border border-slate-200 rounded-xl animate-pulse" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Inventory Intelligence
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Deterministic alerts derived from your live stock levels, reorder thresholds, and expiry dates.
          </p>
        </div>
        <Link
          href="/operations"
          className="inline-flex items-center justify-center px-4 py-2 text-sm font-medium rounded-lg bg-blue-700 text-white hover:bg-blue-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
        >
          Take Action in Operations
        </Link>
      </div>

      {/* Low-Stock Alerts */}
      <section className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-amber-600" aria-hidden="true" />
          <h2 className="text-base font-semibold text-slate-900">
            Low-Stock &amp; Stockout Alerts ({report.lowStockAlerts.length})
          </h2>
        </div>
        {report.lowStockAlerts.length === 0 ? (
          <div className="p-6 flex items-center gap-2 text-sm text-emerald-800">
            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            All products are currently above their configured reorder thresholds.
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {report.lowStockAlerts.map((alert) => (
              <li key={alert.id} className="p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={`px-2 py-0.5 rounded text-xs font-semibold ${
                        alert.severity === "critical"
                          ? "bg-red-100 text-red-900"
                          : "bg-amber-100 text-amber-950"
                      }`}
                    >
                      {alert.title}
                    </span>
                    <span className="font-semibold text-sm text-slate-900">
                      {alert.productName}
                    </span>
                    <span className="text-xs text-slate-500">{alert.productSku}</span>
                  </div>
                  <p className="text-xs text-slate-600 mt-1">{alert.explanation}</p>
                </div>
                <Link
                  href="/purchases"
                  className="text-xs font-semibold text-blue-700 hover:underline shrink-0"
                >
                  Create PO →
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Expiry Warnings */}
      <section className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center gap-2">
          <Clock className="w-4 h-4 text-red-600" aria-hidden="true" />
          <h2 className="text-base font-semibold text-slate-900">
            Expiry &amp; Spoilage Warnings ({report.expiryAlerts.length})
          </h2>
        </div>
        {report.expiryAlerts.length === 0 ? (
          <div className="p-6 flex items-center gap-2 text-sm text-emerald-800">
            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            No expired or near-expiry (≤ 7 days) products detected.
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {report.expiryAlerts.map((alert) => (
              <li key={alert.id} className="p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={`px-2 py-0.5 rounded text-xs font-semibold ${
                        alert.severity === "critical"
                          ? "bg-red-100 text-red-900"
                          : "bg-amber-100 text-amber-950"
                      }`}
                    >
                      {alert.title}
                    </span>
                    <span className="font-semibold text-sm text-slate-900">
                      {alert.productName}
                    </span>
                    <span className="text-xs text-slate-500">{alert.productSku}</span>
                  </div>
                  <p className="text-xs text-slate-600 mt-1">{alert.explanation}</p>
                </div>
                <Link
                  href="/operations"
                  className="text-xs font-semibold text-blue-700 hover:underline shrink-0"
                >
                  Adjust / Dispose →
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Overstock Intelligence (honest about data sufficiency) */}
      <section className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center gap-2">
          <Info className="w-4 h-4 text-blue-700" aria-hidden="true" />
          <h2 className="text-base font-semibold text-slate-900">
            Overstock &amp; Demand Analysis
          </h2>
        </div>

        <div className="p-6 space-y-4">
          <div
            className={`p-3.5 rounded-lg border text-xs ${
              report.hasSufficientSalesData
                ? "bg-blue-50 border-blue-200 text-blue-950"
                : "bg-slate-50 border-slate-200 text-slate-700"
            }`}
          >
            <strong>Data Status:</strong> {report.salesDataMessage}
          </div>

          {report.hasSufficientSalesData && report.overstockAlerts.length === 0 && (
            <p className="text-sm text-slate-600">
              No products currently exceed the 45-day supply overstock threshold.
            </p>
          )}

          {report.overstockAlerts.length > 0 && (
            <ul className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
              {report.overstockAlerts.map((alert) => (
                <li key={alert.id} className="p-4">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded text-xs font-semibold bg-blue-100 text-blue-900">
                      {alert.title}
                    </span>
                    <span className="font-semibold text-sm text-slate-900">
                      {alert.productName}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 mt-1">{alert.explanation}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}

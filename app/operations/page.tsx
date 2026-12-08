"use client";

import React, { useMemo, useState } from "react";
import { PlusCircle, ShoppingCart, SlidersHorizontal, History, Download } from "lucide-react";
import type { StockOperationType } from "@/domain/types";
import {
  getExpiryStatus,
  getLocalDateString,
  getStockStatus,
  operationsToCsv,
} from "@/domain/inventory/calculations";
import { isDiscreteUnit } from "@/lib/validation/schemas";
import { useInventory } from "@/components/providers/InventoryProvider";
import { StockStatusBadge } from "@/components/ui/StatusBadge";

function createKey(): string {
  return `op_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

export default function StockOperationsPage() {
  const { products, operations, isHydrated, runStockOperation } = useInventory();

  const [selectedProductId, setSelectedProductId] = useState<string>("");
  const [opType, setOpType] = useState<StockOperationType>("sale");
  const [quantity, setQuantity] = useState<string>("1");
  const [reason, setReason] = useState<string>("");
  const [idempotencyKey, setIdempotencyKey] = useState<string>(createKey);
  const [submitting, setSubmitting] = useState(false);

  const [feedback, setFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const effectiveProductId = selectedProductId || products[0]?.id || "";
  const selectedProduct = useMemo(
    () => products.find((p) => p.id === effectiveProductId) ?? null,
    [products, effectiveProductId]
  );

  const todayStr = getLocalDateString();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    setSubmitting(true);
    setFeedback(null);
    setFieldErrors({});

    const res = runStockOperation({
      productId: effectiveProductId,
      type: opType,
      quantity,
      reason,
      idempotencyKey,
    });

    setFeedback({ ok: res.ok, message: res.message });
    setFieldErrors(res.fieldErrors ?? {});

    if (res.ok) {
      setIdempotencyKey(createKey());
      if (opType === "adjust") setReason("");
      setQuantity("1");
    }
    setSubmitting(false);
  };

  if (!isHydrated) {
    return (
      <div className="space-y-4" aria-busy="true" aria-label="Loading stock operations">
        <div className="h-8 w-52 bg-slate-200 rounded animate-pulse" />
        <div className="h-72 bg-white border border-slate-200 rounded-xl animate-pulse" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
          Stock Operations
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Receive stock, record sales, or perform reasoned stock adjustments. Negative stock is blocked.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Operation Form */}
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 shadow-sm space-y-5">
          <div className="flex rounded-lg border border-slate-200 p-1 bg-slate-50" role="group" aria-label="Operation type">
            {(
              [
                { id: "sale", label: "Record Sale", icon: ShoppingCart },
                { id: "add", label: "Add Stock", icon: PlusCircle },
                { id: "adjust", label: "Adjust Stock", icon: SlidersHorizontal },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = opType === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setOpType(tab.id);
                    setFeedback(null);
                    setFieldErrors({});
                    setIdempotencyKey(createKey());
                  }}
                  aria-pressed={active}
                  className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-2 text-xs font-semibold rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                    active
                      ? "bg-white text-blue-800 shadow-sm border border-slate-200"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  {tab.label}
                </button>
              );
            })}
          </div>

          {feedback && (
            <div
              role={feedback.ok ? "status" : "alert"}
              className={`p-3.5 rounded-lg border text-xs font-medium ${
                feedback.ok
                  ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                  : "bg-red-50 border-red-200 text-red-900"
              }`}
            >
              {feedback.message}
            </div>
          )}

          {products.length === 0 ? (
            <p className="text-sm text-slate-600">
              Add at least one product in Inventory before recording stock operations.
            </p>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <div>
                <label
                  htmlFor="op-product"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Product *
                </label>
                <select
                  id="op-product"
                  value={effectiveProductId}
                  onChange={(e) => {
                    setSelectedProductId(e.target.value);
                    setFeedback(null);
                    setIdempotencyKey(createKey());
                  }}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.sku}) — {p.currentStock} {p.unit}
                    </option>
                  ))}
                </select>
                {fieldErrors.productId && (
                  <p className="mt-1 text-xs text-red-700" role="alert">
                    {fieldErrors.productId}
                  </p>
                )}
              </div>

              {selectedProduct && (
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between gap-2 text-xs">
                  <div>
                    <span className="text-slate-500 block">Available Stock</span>
                    <span className="font-bold text-slate-900 tabular-nums text-sm">
                      {selectedProduct.currentStock} {selectedProduct.unit}
                    </span>
                    <span className="text-slate-500 block mt-0.5">
                      {isDiscreteUnit(selectedProduct.unit)
                        ? "Integer quantities only"
                        : "Up to 3 decimal places"}
                      {selectedProduct.expiryDate &&
                      getExpiryStatus(selectedProduct.expiryDate, todayStr) === "expired"
                        ? " · EXPIRED (cannot be sold)"
                        : ""}
                    </span>
                  </div>
                  <StockStatusBadge status={getStockStatus(selectedProduct)} />
                </div>
              )}

              <div>
                <label
                  htmlFor="op-quantity"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  {opType === "adjust"
                    ? "Quantity Change (positive or negative, e.g. -2 or 5) *"
                    : opType === "sale"
                      ? "Sale Quantity *"
                      : "Quantity to Add *"}
                </label>
                <input
                  id="op-quantity"
                  type="number"
                  step="any"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  aria-invalid={Boolean(fieldErrors.quantity)}
                  aria-describedby={fieldErrors.quantity ? "qty-error" : undefined}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-600"
                  required
                />
                {fieldErrors.quantity && (
                  <p id="qty-error" className="mt-1 text-xs text-red-700" role="alert">
                    {fieldErrors.quantity}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="op-reason"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  {opType === "adjust"
                    ? "Adjustment Reason (Required) *"
                    : "Note / Reason (Optional)"}
                </label>
                <input
                  id="op-reason"
                  type="text"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder={
                    opType === "adjust"
                      ? "e.g. Damaged packaging, expired disposal, physical count"
                      : opType === "sale"
                        ? "e.g. Counter sale"
                        : "e.g. Supplier delivery"
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 px-4 text-sm font-semibold rounded-lg bg-blue-700 text-white hover:bg-blue-800 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              >
                {submitting
                  ? "Processing..."
                  : opType === "sale"
                    ? "Confirm Sale & Deduct Stock"
                    : opType === "add"
                      ? "Confirm Stock Addition"
                      : "Apply Stock Adjustment"}
              </button>
            </form>
          )}
        </section>

        {/* Operation History */}
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-900">
              Operation History
            </h2>
            <div className="flex items-center gap-3">
              <span className="text-xs text-slate-600 tabular-nums">
                {operations.length} recorded
              </span>
              <button
                type="button"
                disabled={operations.length === 0}
                onClick={() => {
                  const csv = operationsToCsv(operations);
                  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement("a");
                  a.href = url;
                  a.download = `stockmind-operations-${todayStr}.csv`;
                  a.click();
                  URL.revokeObjectURL(url);
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                Export CSV
              </button>
            </div>
          </div>

          {operations.length === 0 ? (
            <div className="p-10 text-center">
              <History className="w-9 h-9 text-slate-400 mx-auto mb-2" aria-hidden="true" />
              <p className="text-sm font-medium text-slate-800">
                No operations recorded yet
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Every sale, stock addition, and adjustment appears here with full audit details.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600 uppercase tracking-wider">
                    <th scope="col" className="py-3 px-4">Product</th>
                    <th scope="col" className="py-3 px-4">Type</th>
                    <th scope="col" className="py-3 px-4 text-right">Change</th>
                    <th scope="col" className="py-3 px-4 text-right">Stock</th>
                    <th scope="col" className="py-3 px-4">Reason</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                  {operations.map((op) => (
                    <tr key={op.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-900">
                          {op.productName}
                        </div>
                        <div className="text-xs text-slate-500">
                          {new Date(op.createdAt).toLocaleString()}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <span className="inline-flex px-2 py-0.5 rounded text-xs font-medium bg-slate-100 text-slate-800 uppercase">
                          {op.type}
                        </span>
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-semibold tabular-nums ${
                          op.quantityDelta > 0 ? "text-emerald-700" : "text-red-700"
                        }`}
                      >
                        {op.quantityDelta > 0
                          ? `+${op.quantityDelta}`
                          : op.quantityDelta}{" "}
                        {op.unit}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums text-slate-700">
                        {op.previousStock} → <strong>{op.newStock}</strong>
                      </td>
                      <td className="py-3 px-4 text-slate-600">{op.reason}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

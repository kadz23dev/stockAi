"use client";

import React, { useMemo, useState } from "react";
import { ClipboardCheck, PlusCircle, Send, XCircle } from "lucide-react";
import { getLocalDateString } from "@/domain/inventory/calculations";
import { useInventory } from "@/components/providers/InventoryProvider";
import { FeedbackBanner } from "@/components/ui/FeedbackBanner";
import { LoadingSkeleton } from "@/components/ui/LoadingSkeleton";
import { formatCurrency } from "@/lib/utils/format";
import type { PurchaseOrderStatus } from "@/domain/types";

function StatusPill({ status }: { status: PurchaseOrderStatus }) {
  const styles: Record<PurchaseOrderStatus, string> = {
    draft: "bg-slate-100 text-slate-800 border-slate-200",
    ordered: "bg-blue-100 text-blue-900 border-blue-200",
    received: "bg-emerald-100 text-emerald-900 border-emerald-200",
    cancelled: "bg-red-100 text-red-900 border-red-200",
  };
  return (
    <span
      className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold border capitalize ${styles[status]}`}
    >
      {status}
    </span>
  );
}

export default function PurchaseOrdersPage() {
  const {
    products,
    purchaseOrders,
    isHydrated,
    createPurchaseOrder,
    updatePurchaseOrderStatus,
    receivePurchaseOrder,
  } = useInventory();

  const [selectedProductId, setSelectedProductId] = useState("");
  const [supplierName, setSupplierName] = useState("");
  const [quantityOrdered, setQuantityOrdered] = useState("10");
  const [unitCost, setUnitCost] = useState("");
  const [expectedDeliveryDate, setExpectedDeliveryDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 3);
    return getLocalDateString(d);
  });

  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(
    null
  );
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const effectiveProductId = selectedProductId || products[0]?.id || "";
  const selectedProduct = useMemo(
    () => products.find((p) => p.id === effectiveProductId) ?? null,
    [products, effectiveProductId]
  );

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setFieldErrors({});

    const res = createPurchaseOrder({
      supplierName,
      productId: effectiveProductId,
      quantityOrdered,
      unitCost: unitCost || String(selectedProduct?.purchaseCost ?? 0),
      expectedDeliveryDate,
    });

    setFeedback({ ok: res.ok, message: res.message });
    setFieldErrors(res.fieldErrors ?? {});
    if (res.ok) {
      setSupplierName("");
      setQuantityOrdered("10");
      setUnitCost("");
    }
  };

  if (!isHydrated) {
    return <LoadingSkeleton label="Loading purchase orders" />;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
          Purchase Orders &amp; Receiving
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Create draft supplier orders, mark them ordered, and receive stock directly into inventory.
        </p>
      </div>

      {feedback && (
        <FeedbackBanner
          ok={feedback.ok}
          message={feedback.message}
          onDismiss={() => setFeedback(null)}
        />
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Create Draft PO Form */}
        <section className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6 shadow-sm space-y-4">
          <h2 className="text-base font-semibold text-slate-900">
            Create Draft Purchase Order
          </h2>

          {products.length === 0 ? (
            <p className="text-sm text-slate-600">
              Add a product in Inventory before creating purchase orders.
            </p>
          ) : (
            <form onSubmit={handleCreate} className="space-y-4" noValidate>
              <div>
                <label
                  htmlFor="po-supplier"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Supplier Name *
                </label>
                <input
                  id="po-supplier"
                  type="text"
                  value={supplierName}
                  onChange={(e) => setSupplierName(e.target.value)}
                  placeholder="e.g. Metro Fresh Distributors"
                  aria-invalid={Boolean(fieldErrors.supplierName)}
                  aria-describedby={
                    fieldErrors.supplierName ? "po-supplier-error" : undefined
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                  required
                />
                {fieldErrors.supplierName && (
                  <p id="po-supplier-error" className="mt-1 text-xs text-red-700" role="alert">
                    {fieldErrors.supplierName}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="po-product"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Product *
                </label>
                <select
                  id="po-product"
                  value={effectiveProductId}
                  onChange={(e) => setSelectedProductId(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.sku}) — {p.currentStock} {p.unit}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="po-qty"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Quantity ({selectedProduct?.unit ?? "units"}) *
                  </label>
                  <input
                    id="po-qty"
                    type="number"
                    step="any"
                    min="0"
                    value={quantityOrdered}
                    onChange={(e) => setQuantityOrdered(e.target.value)}
                    aria-invalid={Boolean(fieldErrors.quantityOrdered)}
                    aria-describedby={
                      fieldErrors.quantityOrdered ? "po-qty-error" : undefined
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-600"
                    required
                  />
                  {fieldErrors.quantityOrdered && (
                    <p id="po-qty-error" className="mt-1 text-xs text-red-700" role="alert">
                      {fieldErrors.quantityOrdered}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="po-cost"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Unit Cost (₹)
                  </label>
                  <input
                    id="po-cost"
                    type="number"
                    step="0.01"
                    min="0"
                    value={unitCost}
                    onChange={(e) => setUnitCost(e.target.value)}
                    placeholder={String(selectedProduct?.purchaseCost ?? 0)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="po-date"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Expected Delivery Date *
                </label>
                <input
                  id="po-date"
                  type="date"
                  value={expectedDeliveryDate}
                  onChange={(e) => setExpectedDeliveryDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                  required
                />
                {fieldErrors.expectedDeliveryDate && (
                  <p className="mt-1 text-xs text-red-700" role="alert">
                    {fieldErrors.expectedDeliveryDate}
                  </p>
                )}
              </div>

              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-semibold rounded-lg bg-blue-700 text-white hover:bg-blue-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              >
                <PlusCircle className="w-4 h-4" aria-hidden="true" />
                Create Draft PO
              </button>
            </form>
          )}
        </section>

        {/* Purchase Orders List */}
        <section className="lg:col-span-8 bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">
              Purchase Orders ({purchaseOrders.length})
            </h2>
          </div>

          {purchaseOrders.length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-sm font-medium text-slate-800">
                No purchase orders created yet
              </p>
              <p className="text-xs text-slate-600 mt-1">
                Create a draft purchase order to plan replenishment and receive incoming stock.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {purchaseOrders.map((po) => (
                <div
                  key={po.id}
                  className="p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-sm text-slate-900">
                        {po.poNumber}
                      </span>
                      <StatusPill status={po.status} />
                      <span className="text-xs text-slate-600">
                        Supplier: <strong>{po.supplierName}</strong>
                      </span>
                    </div>
                    <p className="text-sm text-slate-800">
                      {po.productName} ({po.productSku}) —{" "}
                      <strong className="tabular-nums">
                        {po.quantityOrdered} {po.unit}
                      </strong>{" "}
                      @ {formatCurrency(po.unitCost)} (Est.{" "}
                      {formatCurrency(po.quantityOrdered * po.unitCost)})
                    </p>
                    <p className="text-xs text-slate-600">
                      Expected delivery: {po.expectedDeliveryDate}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {po.status === "draft" && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            const res = updatePurchaseOrderStatus(po.id, "ordered");
                            setFeedback({ ok: res.ok, message: res.message });
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md bg-blue-700 text-white hover:bg-blue-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                        >
                          <Send className="w-3.5 h-3.5" aria-hidden="true" />
                          Mark Ordered
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const res = updatePurchaseOrderStatus(po.id, "cancelled");
                            setFeedback({ ok: res.ok, message: res.message });
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                        >
                          <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                          Cancel
                        </button>
                      </>
                    )}

                    {po.status === "ordered" && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            const res = receivePurchaseOrder(
                              po.id,
                              `receive_${po.id}`
                            );
                            setFeedback({ ok: res.ok, message: res.message });
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md bg-emerald-700 text-white hover:bg-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                        >
                          <ClipboardCheck className="w-3.5 h-3.5" aria-hidden="true" />
                          Receive Stock
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const res = updatePurchaseOrderStatus(po.id, "cancelled");
                            setFeedback({ ok: res.ok, message: res.message });
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                        >
                          Cancel
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

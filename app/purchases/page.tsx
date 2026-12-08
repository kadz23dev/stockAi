"use client";

import React, { useMemo, useState } from "react";
import { PlusCircle } from "lucide-react";
import { getLocalDateString } from "@/domain/inventory/calculations";
import { useInventory } from "@/components/providers/InventoryProvider";
import { FeedbackBanner } from "@/components/ui/FeedbackBanner";
import { LoadingSkeleton } from "@/components/ui/LoadingSkeleton";
import { PurchaseOrderList } from "@/components/purchases/PurchaseOrderList";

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

  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);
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

        <PurchaseOrderList
          purchaseOrders={purchaseOrders}
          onTransition={(poId, nextStatus) => {
            const res = updatePurchaseOrderStatus(poId, nextStatus);
            setFeedback({ ok: res.ok, message: res.message });
          }}
          onReceive={(poId) => {
            const res = receivePurchaseOrder(poId, `receive_${poId}`);
            setFeedback({ ok: res.ok, message: res.message });
          }}
        />
      </div>
    </div>
  );
}

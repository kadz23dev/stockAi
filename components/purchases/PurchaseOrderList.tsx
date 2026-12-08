import React from "react";
import { ClipboardCheck, Send, XCircle } from "lucide-react";
import type { PurchaseOrder, PurchaseOrderStatus } from "@/domain/types";
import { formatCurrency } from "@/lib/utils/format";

const STATUS_STYLES: Record<PurchaseOrderStatus, string> = {
  draft: "bg-slate-100 text-slate-800 border-slate-200",
  ordered: "bg-blue-100 text-blue-900 border-blue-200",
  received: "bg-emerald-100 text-emerald-900 border-emerald-200",
  cancelled: "bg-red-100 text-red-900 border-red-200",
};

interface PurchaseOrderListProps {
  purchaseOrders: PurchaseOrder[];
  onTransition: (poId: string, nextStatus: "ordered" | "cancelled") => void;
  onReceive: (poId: string) => void;
}

export function PurchaseOrderList({
  purchaseOrders,
  onTransition,
  onReceive,
}: PurchaseOrderListProps) {
  return (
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
                  <span
                    className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold border capitalize ${STATUS_STYLES[po.status]}`}
                  >
                    {po.status}
                  </span>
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
                      onClick={() => onTransition(po.id, "ordered")}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md bg-blue-700 text-white hover:bg-blue-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                    >
                      <Send className="w-3.5 h-3.5" aria-hidden="true" />
                      Mark Ordered
                    </button>
                    <button
                      type="button"
                      onClick={() => onTransition(po.id, "cancelled")}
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
                      onClick={() => onReceive(po.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md bg-emerald-700 text-white hover:bg-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                    >
                      <ClipboardCheck className="w-3.5 h-3.5" aria-hidden="true" />
                      Receive Stock
                    </button>
                    <button
                      type="button"
                      onClick={() => onTransition(po.id, "cancelled")}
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
  );
}

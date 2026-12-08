import React from "react";
import { Pencil, Eye } from "lucide-react";
import type { Product } from "@/domain/types";
import { getExpiryStatus, getStockStatus } from "@/domain/inventory/status";
import { ExpiryStatusBadge, StockStatusBadge } from "@/components/ui/StatusBadge";
import { formatCurrency } from "@/lib/utils/format";

interface InventoryTableProps {
  products: Product[];
  todayStr: string;
  onViewDetails: (product: Product) => void;
  onEdit: (product: Product) => void;
}

export function InventoryTable({
  products,
  todayStr,
  onViewDetails,
  onEdit,
}: InventoryTableProps) {
  return (
    <>
      <div className="hidden md:block bg-white border border-slate-200 rounded-xl shadow-sm overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <caption className="sr-only">
            Store inventory catalog with stock levels, thresholds, expiry, and pricing
          </caption>
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600 uppercase tracking-wider">
              <th scope="col" className="py-3.5 px-4">Product / SKU</th>
              <th scope="col" className="py-3.5 px-4">Category</th>
              <th scope="col" className="py-3.5 px-4 text-right">Stock</th>
              <th scope="col" className="py-3.5 px-4 text-right">Threshold</th>
              <th scope="col" className="py-3.5 px-4">Status</th>
              <th scope="col" className="py-3.5 px-4">Expiry</th>
              <th scope="col" className="py-3.5 px-4 text-right">Cost / Price</th>
              <th scope="col" className="py-3.5 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm">
            {products.map((p) => {
              const stockStatus = getStockStatus(p);
              const expiryStatus = getExpiryStatus(p.expiryDate, todayStr);
              return (
                <tr key={p.id} className="hover:bg-slate-50/70">
                  <td className="py-3.5 px-4">
                    <div className="font-medium text-slate-900">{p.name}</div>
                    <div className="text-xs text-slate-600">{p.sku}</div>
                  </td>
                  <td className="py-3.5 px-4 text-slate-700">{p.category}</td>
                  <td className="py-3.5 px-4 text-right font-semibold tabular-nums text-slate-900">
                    {p.currentStock} {p.unit}
                  </td>
                  <td className="py-3.5 px-4 text-right tabular-nums text-slate-600">
                    {p.reorderThreshold} {p.unit}
                  </td>
                  <td className="py-3.5 px-4">
                    <StockStatusBadge status={stockStatus} />
                  </td>
                  <td className="py-3.5 px-4">
                    <ExpiryStatusBadge status={expiryStatus} expiryDate={p.expiryDate} />
                  </td>
                  <td className="py-3.5 px-4 text-right tabular-nums text-slate-700">
                    <div>{formatCurrency(p.purchaseCost)}</div>
                    <div className="text-xs text-slate-600">
                      Sell: {formatCurrency(p.sellingPrice)}
                    </div>
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onViewDetails(p)}
                        aria-label={`View details for ${p.name}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                      >
                        <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                        Details
                      </button>
                      <button
                        type="button"
                        onClick={() => onEdit(p)}
                        aria-label={`Edit ${p.name}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                      >
                        <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                        Edit
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="md:hidden space-y-3">
        {products.map((p) => {
          const stockStatus = getStockStatus(p);
          const expiryStatus = getExpiryStatus(p.expiryDate, todayStr);
          return (
            <div
              key={p.id}
              className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-semibold text-slate-900 text-sm">{p.name}</h3>
                  <p className="text-xs text-slate-600">
                    {p.sku} · {p.category}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onViewDetails(p)}
                    aria-label={`View details for ${p.name}`}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 rounded-md"
                  >
                    <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                    Details
                  </button>
                  <button
                    type="button"
                    onClick={() => onEdit(p)}
                    aria-label={`Edit ${p.name}`}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 rounded-md"
                  >
                    <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                    Edit
                  </button>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <StockStatusBadge status={stockStatus} />
                <ExpiryStatusBadge status={expiryStatus} expiryDate={p.expiryDate} />
              </div>
              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 text-xs">
                <div>
                  <span className="text-slate-600 block">Stock</span>
                  <span className="font-semibold tabular-nums text-slate-900">
                    {p.currentStock} {p.unit}
                  </span>
                </div>
                <div>
                  <span className="text-slate-600 block">Reorder at</span>
                  <span className="font-medium tabular-nums text-slate-700">
                    {p.reorderThreshold} {p.unit}
                  </span>
                </div>
                <div>
                  <span className="text-slate-600 block">Sell Price</span>
                  <span className="font-medium tabular-nums text-slate-700">
                    {formatCurrency(p.sellingPrice)}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}

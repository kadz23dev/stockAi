"use client";

import React, { useMemo, useRef } from "react";
import Link from "next/link";
import { X } from "lucide-react";
import type { Product, StockOperation } from "@/domain/types";
import {
  getExpiryStatus,
  getLocalDateString,
  getStockStatus,
} from "@/domain/inventory/calculations";
import {
  ExpiryStatusBadge,
  StockStatusBadge,
} from "@/components/ui/StatusBadge";
import { useModalFocusTrap } from "@/lib/utils/useModalFocusTrap";
import { formatCurrency } from "@/lib/utils/format";

interface ProductDetailModalProps {
  product: Product | null;
  operations: StockOperation[];
  onClose: () => void;
  onEdit: (product: Product) => void;
}

export function ProductDetailModal({
  product,
  operations,
  onClose,
  onEdit,
}: ProductDetailModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  useModalFocusTrap(Boolean(product), dialogRef, onClose);

  const productOps = useMemo(
    () => (product ? operations.filter((op) => op.productId === product.id) : []),
    [product, operations]
  );

  if (!product) return null;

  const todayStr = getLocalDateString();
  const stockStatus = getStockStatus(product);
  const expiryStatus = getExpiryStatus(product.expiryDate, todayStr);
  const unitMargin = product.sellingPrice - product.purchaseCost;
  const stockValue = product.currentStock * product.purchaseCost;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="detail-modal-title"
    >
      <div
        ref={dialogRef}
        className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-xl overflow-hidden my-auto"
      >
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 id="detail-modal-title" className="text-lg font-semibold text-slate-900">
              {product.name}
            </h2>
            <p className="text-xs text-slate-600">
              {product.sku} · {product.category}
            </p>
          </div>
          <button
            type="button"
            autoFocus
            onClick={onClose}
            aria-label="Close product details"
            className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <StockStatusBadge status={stockStatus} />
            <ExpiryStatusBadge status={expiryStatus} expiryDate={product.expiryDate} />
          </div>

          <dl className="grid grid-cols-2 sm:grid-cols-3 gap-4 p-4 rounded-lg bg-slate-50 border border-slate-200 text-xs">
            <div>
              <dt className="text-slate-600">Current Stock</dt>
              <dd className="font-bold text-slate-900 text-sm tabular-nums mt-0.5">
                {product.currentStock} {product.unit}
              </dd>
            </div>
            <div>
              <dt className="text-slate-600">Reorder Threshold</dt>
              <dd className="font-semibold text-slate-800 text-sm tabular-nums mt-0.5">
                {product.reorderThreshold} {product.unit}
              </dd>
            </div>
            <div>
              <dt className="text-slate-600">Stock Valuation</dt>
              <dd className="font-semibold text-slate-800 text-sm tabular-nums mt-0.5">
                {formatCurrency(stockValue)}
              </dd>
            </div>
            <div>
              <dt className="text-slate-600">Purchase Cost</dt>
              <dd className="font-medium text-slate-800 tabular-nums mt-0.5">
                {formatCurrency(product.purchaseCost)}
              </dd>
            </div>
            <div>
              <dt className="text-slate-600">Selling Price</dt>
              <dd className="font-medium text-slate-800 tabular-nums mt-0.5">
                {formatCurrency(product.sellingPrice)}
              </dd>
            </div>
            <div>
              <dt className="text-slate-600">Unit Margin</dt>
              <dd
                className={`font-semibold tabular-nums mt-0.5 ${
                  unitMargin >= 0 ? "text-emerald-700" : "text-red-700"
                }`}
              >
                {formatCurrency(unitMargin)}
              </dd>
            </div>
          </dl>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-600 mb-2">
              Recent Activity for this Product ({productOps.length})
            </h3>
            {productOps.length === 0 ? (
              <p className="text-xs text-slate-500 py-3 border border-dashed border-slate-200 rounded-lg text-center">
                No stock operations recorded for this product yet.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100 border border-slate-200 rounded-lg max-h-48 overflow-y-auto text-xs">
                {productOps.slice(0, 8).map((op) => (
                  <li key={op.id} className="p-3 flex items-center justify-between gap-2">
                    <div>
                      <span className="font-semibold uppercase text-slate-800">
                        {op.type}
                      </span>{" "}
                      <span className="text-slate-600">· {op.reason}</span>
                    </div>
                    <span
                      className={`font-semibold tabular-nums ${
                        op.quantityDelta > 0 ? "text-emerald-700" : "text-red-700"
                      }`}
                    >
                      {op.quantityDelta > 0 ? `+${op.quantityDelta}` : op.quantityDelta}{" "}
                      {op.unit} (→ {op.newStock})
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="pt-2 flex flex-wrap items-center justify-end gap-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => {
                onClose();
                onEdit(product);
              }}
              className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              Edit Product
            </button>
            <Link
              href="/operations"
              onClick={onClose}
              className="px-3.5 py-2 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              Record Operation
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

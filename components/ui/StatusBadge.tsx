import React from "react";
import { AlertTriangle, CheckCircle2, Clock, XCircle } from "lucide-react";
import type { ExpiryStatus, StockStatus } from "@/domain/types";

export function StockStatusBadge({ status }: { status: StockStatus }) {
  if (status === "out_of_stock") {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-900 border border-red-200">
        <XCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        Out of stock
      </span>
    );
  }
  if (status === "low_stock") {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-950 border border-amber-200">
        <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        Low stock
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-100 text-emerald-900 border border-emerald-200">
      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      Healthy
    </span>
  );
}

export function ExpiryStatusBadge({
  status,
  expiryDate,
}: {
  status: ExpiryStatus;
  expiryDate: string | null;
}) {
  if (status === "none" || !expiryDate) {
    return <span className="text-xs text-slate-500">No expiry</span>;
  }
  if (status === "expired") {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-900 border border-red-200">
        <XCircle className="w-3 h-3 shrink-0" aria-hidden="true" />
        Expired ({expiryDate})
      </span>
    );
  }
  if (status === "expiring_today") {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-900 border border-red-200">
        <AlertTriangle className="w-3 h-3 shrink-0" aria-hidden="true" />
        Expires today ({expiryDate})
      </span>
    );
  }
  if (status === "expiring_soon") {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-950 border border-amber-200">
        <Clock className="w-3 h-3 shrink-0" aria-hidden="true" />
        Soon ({expiryDate})
      </span>
    );
  }
  return <span className="text-xs text-slate-700 tabular-nums">{expiryDate}</span>;
}

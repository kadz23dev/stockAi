import React from "react";

export function LoadingSkeleton({ label }: { label: string }) {
  return (
    <div className="space-y-4" aria-busy="true" aria-label={label}>
      <div className="h-8 w-52 bg-slate-200 rounded animate-pulse" />
      <div className="h-64 bg-white border border-slate-200 rounded-xl animate-pulse" />
    </div>
  );
}

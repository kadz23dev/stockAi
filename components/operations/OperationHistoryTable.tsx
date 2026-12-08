import React from "react";
import { Download, History } from "lucide-react";
import type { StockOperation } from "@/domain/types";
import { operationsToCsv } from "@/domain/inventory/csv";
import { downloadCsvFile } from "@/lib/utils/download";

interface OperationHistoryTableProps {
  operations: StockOperation[];
  todayStr: string;
  pageSize?: number;
}

export function OperationHistoryTable({
  operations,
  todayStr,
  pageSize = 20,
}: OperationHistoryTableProps) {
  return (
    <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
      <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-slate-900">Operation History</h2>
        <div className="flex items-center gap-3">
          <span className="text-xs text-slate-600 tabular-nums">
            {operations.length} recorded
          </span>
          <button
            type="button"
            disabled={operations.length === 0}
            aria-label="Export operation history as CSV"
            onClick={() =>
              downloadCsvFile(
                `stockmind-operations-${todayStr}.csv`,
                operationsToCsv(operations)
              )
            }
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
          <p className="text-xs text-slate-600 mt-1">
            Every sale, stock addition, and adjustment appears here with full audit details.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <caption className="sr-only">
              Stock operation audit history showing additions, sales, and adjustments
            </caption>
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
              {operations.slice(0, pageSize).map((op) => (
                <tr key={op.id} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4">
                    <div className="font-medium text-slate-900">{op.productName}</div>
                    <div className="text-xs text-slate-600">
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
                    {op.quantityDelta > 0 ? `+${op.quantityDelta}` : op.quantityDelta}{" "}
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
  );
}

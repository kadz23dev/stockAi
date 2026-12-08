import React from "react";

interface FeedbackBannerProps {
  ok: boolean;
  message: string;
  onDismiss?: () => void;
}

export function FeedbackBanner({ ok, message, onDismiss }: FeedbackBannerProps) {
  return (
    <div
      role={ok ? "status" : "alert"}
      aria-live="polite"
      className={`p-3.5 rounded-lg border text-sm font-medium flex items-center justify-between gap-3 ${
        ok
          ? "bg-emerald-50 border-emerald-200 text-emerald-900"
          : "bg-red-50 border-red-200 text-red-900"
      }`}
    >
      <span>{message}</span>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="text-xs underline shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
        >
          Dismiss
        </button>
      )}
    </div>
  );
}

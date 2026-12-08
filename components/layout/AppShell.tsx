"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Package,
  ArrowLeftRight,
  ClipboardList,
  Lightbulb,
  Menu,
  X,
  RotateCcw,
  Store,
  LogIn,
} from "lucide-react";
import { useInventory } from "@/components/providers/InventoryProvider";

const NAV_ITEMS = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/inventory", label: "Inventory", icon: Package },
  { href: "/operations", label: "Stock Operations", icon: ArrowLeftRight },
  { href: "/purchases", label: "Purchase Orders", icon: ClipboardList },
  { href: "/intelligence", label: "Intelligence", icon: Lightbulb },
  { href: "/login", label: "Account / Login", icon: LogIn },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [resetNotice, setResetNotice] = useState(false);
  const { resetDemo, session, isFirebaseReady, signOut } = useInventory();

  const handleReset = () => {
    resetDemo();
    setResetNotice(true);
    setTimeout(() => setResetNotice(false), 3000);
  };

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-slate-50 text-slate-900">
      {/* Skip to main content for keyboard users */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:top-2 focus:left-2 focus:px-4 focus:py-2 focus:bg-blue-700 focus:text-white focus:rounded-md focus:outline-none"
      >
        Skip to main content
      </a>

      {/* Desktop Sidebar */}
      <aside
        aria-label="Primary navigation"
        className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 bg-white border-r border-slate-200"
      >
        <div className="h-16 flex items-center gap-2.5 px-6 border-b border-slate-200">
          <div className="w-8 h-8 rounded-lg bg-blue-700 text-white flex items-center justify-center font-bold text-sm">
            SM
          </div>
          <div>
            <span className="font-semibold text-slate-900 block leading-tight">
              StockMind AI
            </span>
            <span className="text-xs text-slate-500">Grocery Operations</span>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                  isActive
                    ? "bg-blue-50 text-blue-800"
                    : "text-slate-700 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 bg-slate-50/70 space-y-3">
          <div className="flex items-start gap-2 text-xs text-slate-600">
            <Store className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="font-semibold text-slate-800">
                {session
                  ? "Firebase Synced"
                  : isFirebaseReady
                    ? "Demo Mode (Sign In Available)"
                    : "Demo Mode Active"}
              </p>
              <p className="text-slate-600 leading-snug truncate max-w-[170px]">
                {session
                  ? session.email
                  : "Synthetic data in browser localStorage."}
              </p>
            </div>
          </div>
          {session && (
            <button
              type="button"
              onClick={signOut}
              className="w-full inline-flex items-center justify-center gap-2 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-100"
            >
              Sign Out
            </button>
          )}
          <button
            type="button"
            onClick={handleReset}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            Reset Demo Data
          </button>
          {resetNotice && (
            <p role="status" className="text-xs font-medium text-emerald-700">
              Demo dataset restored.
            </p>
          )}
        </div>
      </aside>

      {/* Mobile Header */}
      <header className="md:hidden bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="flex items-center justify-between h-14 px-4">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-md bg-blue-700 text-white flex items-center justify-center font-bold text-xs">
              SM
            </div>
            <span className="font-semibold text-slate-900 text-sm">
              StockMind AI
            </span>
            <span className="ml-1 px-2 py-0.5 text-[11px] font-medium bg-amber-100 text-amber-900 rounded-full">
              Demo Mode
            </span>
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
            className="p-2 rounded-md text-slate-700 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            {mobileMenuOpen ? (
              <X className="w-5 h-5" aria-hidden="true" />
            ) : (
              <Menu className="w-5 h-5" aria-hidden="true" />
            )}
          </button>
        </div>

        {mobileMenuOpen && (
          <nav
            aria-label="Mobile navigation"
            className="px-3 pb-3 pt-1 border-t border-slate-100 bg-white space-y-1"
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  aria-current={isActive ? "page" : undefined}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium ${
                    isActive
                      ? "bg-blue-50 text-blue-800"
                      : "text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  {item.label}
                </Link>
              );
            })}
            <button
              type="button"
              onClick={() => {
                handleReset();
                setMobileMenuOpen(false);
              }}
              className="w-full flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium text-slate-700 hover:bg-slate-100"
            >
              <RotateCcw className="w-4 h-4 shrink-0" aria-hidden="true" />
              Reset Demo Data
            </button>
          </nav>
        )}
      </header>

      {/* Main Content Area */}
      <div className="flex-1 md:pl-64 flex flex-col min-w-0">
        <div className="bg-amber-50 border-b border-amber-200 px-4 sm:px-6 py-2 text-xs text-amber-950 flex flex-wrap items-center justify-between gap-2">
          <span>
            {session ? (
              <>
                <strong>Firebase Connected ({session.email}):</strong> Inventory synced to Firebase Realtime Database.
              </>
            ) : (
              <>
                <strong>Synthetic Demo Mode:</strong> Sample grocery data is stored locally in your browser.
              </>
            )}
          </span>
          <span className="text-amber-800">Currency: INR (₹)</span>
        </div>

        <main
          id="main-content"
          className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6"
        >
          {children}
        </main>
      </div>
    </div>
  );
}

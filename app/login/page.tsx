"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Lock, ArrowRight, Info, CheckCircle2 } from "lucide-react";
import { firebaseAuthRequest } from "@/lib/firebase/client";
import { useInventory } from "@/components/providers/InventoryProvider";

export default function LoginPage() {
  const router = useRouter();
  const { session, isFirebaseReady, signInSuccess, signOut } = useInventory();

  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isFirebaseReady) return;

    setFeedback(null);
    if (!email.trim() || password.length < 6) {
      setFeedback({
        ok: false,
        message: "Enter a valid email address and a password of at least 6 characters.",
      });
      return;
    }

    setLoading(true);
    const res = await firebaseAuthRequest(mode, email, password);
    if (!res.ok) {
      setFeedback({ ok: false, message: res.message });
      setLoading(false);
      return;
    }

    await signInSuccess(res.session);
    setFeedback({
      ok: true,
      message:
        mode === "signup"
          ? "Account created & synced to Firebase. Redirecting..."
          : "Signed in & synced to Firebase. Redirecting...",
    });
    setLoading(false);
    router.push("/");
  };

  return (
    <div className="max-w-md mx-auto py-8">
      <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-6 sm:p-8 space-y-6">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 text-blue-700 text-xs font-semibold uppercase tracking-wider">
            <Lock className="w-4 h-4" aria-hidden="true" />
            Firebase Store Access
          </div>
          <h1 className="text-2xl font-bold text-slate-900">
            {session ? "Account Connected" : mode === "signin" ? "Sign In" : "Create Account"}
          </h1>
          <p className="text-sm text-slate-600">
            Sync your StockMind AI store inventory with Firebase Auth &amp; Realtime Database.
          </p>
        </div>

        {session ? (
          <div className="space-y-4">
            <div className="p-4 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-950 space-y-1">
              <div className="flex items-center gap-2 font-semibold">
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                Signed in as {session.email}
              </div>
              <p>Inventory changes are syncing to your Firebase Realtime Database store.</p>
            </div>
            <div className="flex gap-3">
              <Link
                href="/"
                className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-semibold rounded-lg bg-blue-700 text-white hover:bg-blue-800"
              >
                Open Dashboard
              </Link>
              <button
                type="button"
                onClick={signOut}
                className="py-2.5 px-4 text-sm font-medium rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
              >
                Sign Out
              </button>
            </div>
          </div>
        ) : !isFirebaseReady ? (
          <div className="space-y-4">
            <div
              role="status"
              className="p-4 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-950 space-y-2"
            >
              <div className="flex items-center gap-2 font-semibold">
                <Info className="w-4 h-4 shrink-0" aria-hidden="true" />
                Demo Mode Active — Firebase Env Vars Not Set
              </div>
              <p>
                Configure <code className="font-mono">NEXT_PUBLIC_FIREBASE_API_KEY</code> and{" "}
                <code className="font-mono">NEXT_PUBLIC_FIREBASE_DATABASE_URL</code> in Vercel
                Environment Variables to enable live Firebase sign-in.
              </p>
            </div>

            <Link
              href="/"
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-semibold rounded-lg bg-blue-700 text-white hover:bg-blue-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              Continue in Demo Mode
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>
        ) : (
          <>
            <div
              className="flex rounded-lg border border-slate-200 p-1 bg-slate-50"
              role="group"
              aria-label="Authentication mode"
            >
              <button
                type="button"
                onClick={() => {
                  setMode("signin");
                  setFeedback(null);
                }}
                aria-pressed={mode === "signin"}
                className={`flex-1 py-2 text-xs font-semibold rounded-md ${
                  mode === "signin"
                    ? "bg-white text-blue-800 shadow-sm border border-slate-200"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("signup");
                  setFeedback(null);
                }}
                aria-pressed={mode === "signup"}
                className={`flex-1 py-2 text-xs font-semibold rounded-md ${
                  mode === "signup"
                    ? "bg-white text-blue-800 shadow-sm border border-slate-200"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Sign Up
              </button>
            </div>

            {feedback && (
              <div
                role={feedback.ok ? "status" : "alert"}
                className={`p-3 rounded-lg border text-xs font-medium ${
                  feedback.ok
                    ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                    : "bg-red-50 border-red-200 text-red-900"
                }`}
              >
                {feedback.message}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <div>
                <label
                  htmlFor="auth-email"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Email Address *
                </label>
                <input
                  id="auth-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                  required
                />
              </div>

              <div>
                <label
                  htmlFor="auth-password"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Password (min 6 characters) *
                </label>
                <input
                  id="auth-password"
                  type="password"
                  autoComplete={mode === "signin" ? "current-password" : "new-password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                  required
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 text-sm font-semibold rounded-lg bg-blue-700 text-white hover:bg-blue-800 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              >
                {loading
                  ? "Connecting to Firebase..."
                  : mode === "signin"
                    ? "Sign In"
                    : "Create Account"}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}

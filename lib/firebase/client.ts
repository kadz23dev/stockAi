import type { DemoState } from "@/lib/demo/storage";
import { parseDemoStatePayload } from "@/lib/demo/storage";

export interface FirebaseSession {
  uid: string;
  email: string;
  idToken: string;
}

const SESSION_KEY = "stockmind_firebase_session_v1";

export function getFirebaseConfig() {
  return {
    apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY?.trim() ?? "",
    authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN?.trim() ?? "",
    databaseURL: process.env.NEXT_PUBLIC_FIREBASE_DATABASE_URL?.trim() ?? "",
    projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim() ?? "",
  };
}

export function isFirebaseConfigured(): boolean {
  const cfg = getFirebaseConfig();
  return cfg.apiKey.length > 0 && cfg.databaseURL.length > 0;
}

export function loadFirebaseSession(): FirebaseSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      typeof parsed?.uid === "string" &&
      typeof parsed?.email === "string" &&
      typeof parsed?.idToken === "string"
    ) {
      return parsed as FirebaseSession;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveFirebaseSession(session: FirebaseSession | null): void {
  if (typeof window === "undefined") return;
  try {
    if (!session) {
      window.sessionStorage.removeItem(SESSION_KEY);
    } else {
      window.sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
    }
  } catch {
    // Ignore storage errors
  }
}

export async function firebaseAuthRequest(
  mode: "signin" | "signup",
  email: string,
  password: string
): Promise<{ ok: true; session: FirebaseSession } | { ok: false; message: string }> {
  const { apiKey } = getFirebaseConfig();
  if (!apiKey) {
    return { ok: false, message: "Firebase API key is not configured." };
  }

  const action = mode === "signin" ? "accounts:signInWithPassword" : "accounts:signUp";
  const url = `https://identitytoolkit.googleapis.com/v1/${action}?key=${encodeURIComponent(apiKey)}`;

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: email.trim(),
        password,
        returnSecureToken: true,
      }),
    });

    const data = await res.json();
    if (!res.ok) {
      const code = String(data?.error?.message ?? "AUTH_ERROR");
      const friendly =
        code === "EMAIL_EXISTS"
          ? "An account with this email already exists."
          : code === "INVALID_LOGIN_CREDENTIALS" || code === "INVALID_PASSWORD" || code === "EMAIL_NOT_FOUND"
            ? "Invalid email or password."
            : code === "OPERATION_NOT_ALLOWED"
              ? "Email/Password sign-in is not enabled in Firebase Console → Authentication."
              : "Authentication failed. Check your credentials and Firebase Auth settings.";
      return { ok: false, message: friendly };
    }

    const session: FirebaseSession = {
      uid: String(data.localId),
      email: String(data.email),
      idToken: String(data.idToken),
    };
    saveFirebaseSession(session);
    return { ok: true, session };
  } catch {
    return { ok: false, message: "Network error reaching Firebase Authentication." };
  }
}

export async function loadFirebaseStoreState(
  session: FirebaseSession
): Promise<DemoState | null> {
  const { databaseURL } = getFirebaseConfig();
  if (!databaseURL) return null;

  const base = databaseURL.replace(/\/+$/, "");
  const url = `${base}/stores/${encodeURIComponent(session.uid)}.json?auth=${encodeURIComponent(session.idToken)}`;

  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const data = await res.json();
    if (!data) return null;
    return parseDemoStatePayload(
      data.products ?? [],
      data.operations ?? [],
      data.purchaseOrders ?? []
    );
  } catch {
    return null;
  }
}

export async function saveFirebaseStoreState(
  session: FirebaseSession,
  state: DemoState
): Promise<boolean> {
  const { databaseURL } = getFirebaseConfig();
  if (!databaseURL) return false;

  const base = databaseURL.replace(/\/+$/, "");
  const url = `${base}/stores/${encodeURIComponent(session.uid)}.json?auth=${encodeURIComponent(session.idToken)}`;

  try {
    const res = await fetch(url, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(state),
    });
    return res.ok;
  } catch {
    return false;
  }
}

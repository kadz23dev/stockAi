import { describe, expect, it, vi } from "vitest";
import nextConfig from "@/next.config";
import { firebaseAuthRequest, isFirebaseConfigured } from "@/lib/firebase/client";

describe("Firebase integration & CSP", () => {
  it("allows Firebase Auth and Realtime DB origins in CSP connect-src", async () => {
    const headerRules = await nextConfig.headers?.();
    const headers = headerRules?.[0]?.headers ?? [];
    const csp = headers.find((h) => h.key === "Content-Security-Policy")?.value ?? "";
    expect(csp).toContain("https://identitytoolkit.googleapis.com");
    expect(csp).toContain("https://*.firebaseio.com");
  });

  it("handles missing Firebase env config safely without crashing", async () => {
    vi.stubEnv("NEXT_PUBLIC_FIREBASE_API_KEY", "");
    vi.stubEnv("NEXT_PUBLIC_FIREBASE_DATABASE_URL", "");
    expect(isFirebaseConfigured()).toBe(false);
    const res = await firebaseAuthRequest("signin", "a@b.com", "secret123");
    expect(res.ok).toBe(false);
    vi.unstubAllEnvs();
  });
});

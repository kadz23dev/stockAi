import { describe, expect, it } from "vitest";
import nextConfig from "@/next.config";
import { parseDemoStatePayload } from "@/lib/demo/storage";
import { escapeCsvCell, operationsToCsv } from "@/domain/inventory/calculations";
import { productInputSchema } from "@/lib/validation/schemas";

describe("Security configuration & hardening", () => {
  it("configures mandatory HTTP security headers and disables X-Powered-By", async () => {
    expect(nextConfig.poweredByHeader).toBe(false);
    const headerRules = await nextConfig.headers?.();
    expect(headerRules).toBeDefined();
    const headers = headerRules?.[0]?.headers ?? [];
    const byKey = new Map(headers.map((h) => [h.key, h.value]));

    expect(byKey.get("X-Content-Type-Options")).toBe("nosniff");
    expect(byKey.get("X-Frame-Options")).toBe("DENY");
    expect(byKey.get("Referrer-Policy")).toBe("strict-origin-when-cross-origin");
    expect(byKey.get("Permissions-Policy")).toContain("camera=()");
    expect(byKey.get("Strict-Transport-Security")).toContain("max-age=31536000");
    expect(byKey.get("Content-Security-Policy")).toContain("frame-ancestors 'none'");
  });

  it("rejects unexpected or injected keys on strict product and storage schemas", () => {
    const injectedInput = productInputSchema.safeParse({
      name: "Milk",
      sku: "MILK-01",
      category: "Dairy",
      unit: "bottle",
      sellingPrice: 30,
      purchaseCost: 20,
      currentStock: 5,
      reorderThreshold: 2,
      injectedAdminFlag: true,
    });
    expect(injectedInput.success).toBe(false);

    const injectedStorage = parseDemoStatePayload(
      [
        {
          id: "id-1",
          name: "Item",
          sku: "SKU-1",
          category: "Dairy",
          unit: "piece",
          sellingPrice: 10,
          purchaseCost: 5,
          currentStock: 1,
          reorderThreshold: 1,
          expiryDate: null,
          updatedAt: "2026-12-08T00:00:00Z",
          evilExtraField: "payload",
        },
      ],
      []
    );
    expect(injectedStorage).toBeNull();
  });

  it("rejects oversized localStorage collections to prevent DoS", () => {
    const oversized = Array.from({ length: 2001 }, (_, i) => ({
      id: `id-${i}`,
      name: "Item",
      sku: `SKU-${i}`,
      category: "Dairy",
      unit: "piece",
      sellingPrice: 10,
      purchaseCost: 5,
      currentStock: 1,
      reorderThreshold: 1,
      expiryDate: null,
      updatedAt: "2026-12-08T00:00:00Z",
    }));
    expect(parseDemoStatePayload(oversized, [])).toBeNull();
  });

  it("rejects XSS-like characters in SKU", () => {
    const res = productInputSchema.safeParse({
      name: "Milk",
      sku: "<script>alert(1)</script>",
      category: "Dairy",
      unit: "bottle",
      sellingPrice: 30,
      purchaseCost: 20,
      currentStock: 5,
      reorderThreshold: 2,
    });
    expect(res.success).toBe(false);
  });

  it("sanitizes formula injection in operations CSV export", () => {
    expect(escapeCsvCell("\t=1+1")).toBe("'\t=1+1");
    const csv = operationsToCsv([
      {
        id: "op1",
        productId: "p1",
        productName: "Milk",
        productSku: "SKU-1",
        unit: "bottle",
        type: "adjust",
        quantityDelta: -1,
        previousStock: 5,
        newStock: 4,
        reason: "=HYPERLINK(\"http://evil.example\")",
        idempotencyKey: "k1",
        createdAt: "2026-12-08T10:00:00Z",
      },
    ]);
    expect(csv).toContain("'=HYPERLINK");
  });
});

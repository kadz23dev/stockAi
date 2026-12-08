import { z } from "zod";
import { ALL_UNITS, type Product, type StockOperation } from "@/domain/types";
import { createDemoProducts } from "@/lib/demo/seed";

const PRODUCTS_KEY = "stockmind_demo_products_v1";
const OPERATIONS_KEY = "stockmind_demo_operations_v1";

const persistedProductSchema = z.object({
  id: z.string().min(1).max(100),
  name: z.string().min(1).max(120),
  sku: z.string().min(1).max(40),
  category: z.string().min(1).max(60),
  unit: z.enum(ALL_UNITS),
  sellingPrice: z.number().finite().min(0),
  purchaseCost: z.number().finite().min(0),
  currentStock: z.number().finite().min(0),
  reorderThreshold: z.number().finite().min(0),
  expiryDate: z.string().max(20).nullable(),
  updatedAt: z.string().min(1).max(40),
});

const persistedOperationSchema = z.object({
  id: z.string().min(1).max(100),
  productId: z.string().min(1).max(100),
  productName: z.string().min(1).max(120),
  productSku: z.string().min(1).max(40),
  unit: z.enum(ALL_UNITS),
  type: z.enum(["add", "sale", "adjust"]),
  quantityDelta: z.number().finite().refine((v) => v !== 0),
  previousStock: z.number().finite().min(0),
  newStock: z.number().finite().min(0),
  reason: z.string().max(200),
  idempotencyKey: z.string().min(1).max(120),
  createdAt: z.string().min(1).max(40),
});

export interface DemoState {
  products: Product[];
  operations: StockOperation[];
}

export function parseDemoStatePayload(
  rawProducts: unknown,
  rawOps: unknown
): DemoState | null {
  const parsedProducts = z.array(persistedProductSchema).max(2000).safeParse(rawProducts);
  const parsedOps = z.array(persistedOperationSchema).max(5000).safeParse(rawOps);
  if (!parsedProducts.success || !parsedOps.success) {
    return null;
  }
  return {
    products: parsedProducts.data,
    operations: parsedOps.data,
  };
}

export function loadDemoState(): DemoState {
  if (typeof window === "undefined") {
    return { products: createDemoProducts(), operations: [] };
  }

  try {
    const rawProducts = window.localStorage.getItem(PRODUCTS_KEY);
    const rawOps = window.localStorage.getItem(OPERATIONS_KEY);

    if (!rawProducts) {
      const initial: DemoState = {
        products: createDemoProducts(),
        operations: [],
      };
      saveDemoState(initial);
      return initial;
    }

    const jsonProducts = JSON.parse(rawProducts);
    const jsonOps = rawOps ? JSON.parse(rawOps) : [];
    const validated = parseDemoStatePayload(jsonProducts, jsonOps);

    if (!validated) {
      throw new Error("Invalid demo state shape");
    }

    return validated;
  } catch {
    const fallback: DemoState = {
      products: createDemoProducts(),
      operations: [],
    };
    saveDemoState(fallback);
    return fallback;
  }
}

export function saveDemoState(state: DemoState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(PRODUCTS_KEY, JSON.stringify(state.products));
    window.localStorage.setItem(OPERATIONS_KEY, JSON.stringify(state.operations));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function resetDemoState(): DemoState {
  const fresh: DemoState = {
    products: createDemoProducts(),
    operations: [],
  };
  saveDemoState(fresh);
  return fresh;
}

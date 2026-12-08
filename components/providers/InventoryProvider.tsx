"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import type { Product, StockOperation, StockOperationType } from "@/domain/types";
import {
  applyStockOperation,
  createProductRecord,
  updateProductRecord,
} from "@/domain/inventory/calculations";
import {
  loadDemoState,
  resetDemoState,
  saveDemoState,
} from "@/lib/demo/storage";
import {
  productInputSchema,
  stockOperationInputSchema,
} from "@/lib/validation/schemas";

export interface ActionResult {
  ok: boolean;
  message: string;
  fieldErrors?: Record<string, string>;
}

interface InventoryContextValue {
  products: Product[];
  operations: StockOperation[];
  isHydrated: boolean;
  addProduct: (raw: unknown) => ActionResult;
  updateProduct: (id: string, raw: unknown) => ActionResult;
  runStockOperation: (raw: {
    productId: string;
    type: StockOperationType;
    quantity: string | number;
    reason: string;
    idempotencyKey: string;
  }) => ActionResult;
  resetDemo: () => void;
}

const InventoryContext = createContext<InventoryContextValue | null>(null);

function extractFieldErrors(
  issues: Array<{ path: (string | number)[]; message: string }>
): Record<string, string> {
  const fieldErrors: Record<string, string> = {};
  for (const issue of issues) {
    const key = String(issue.path[0] ?? "form");
    if (!fieldErrors[key]) fieldErrors[key] = issue.message;
  }
  return fieldErrors;
}

export function InventoryProvider({ children }: { children: React.ReactNode }) {
  const [products, setProducts] = useState<Product[]>([]);
  const [operations, setOperations] = useState<StockOperation[]>([]);
  const [isHydrated, setIsHydrated] = useState(false);

  useEffect(() => {
    const loaded = loadDemoState();
    setProducts(loaded.products);
    setOperations(loaded.operations);
    setIsHydrated(true);
  }, []);

  const persist = (nextProducts: Product[], nextOperations: StockOperation[]) => {
    setProducts(nextProducts);
    setOperations(nextOperations);
    saveDemoState({ products: nextProducts, operations: nextOperations });
  };

  const addProduct = (raw: unknown): ActionResult => {
    const parsed = productInputSchema.safeParse(raw);
    if (!parsed.success) {
      return {
        ok: false,
        message: "Please fix the highlighted fields.",
        fieldErrors: extractFieldErrors(parsed.error.issues),
      };
    }

    const res = createProductRecord(products, operations, parsed.data);
    if (!res.ok) {
      return { ok: false, message: res.message, fieldErrors: res.fieldErrors };
    }

    persist(res.products, res.operations);
    return { ok: true, message: `Added "${res.product.name}" to inventory.` };
  };

  const updateProduct = (id: string, raw: unknown): ActionResult => {
    const parsed = productInputSchema.safeParse(raw);
    if (!parsed.success) {
      return {
        ok: false,
        message: "Please fix the highlighted fields.",
        fieldErrors: extractFieldErrors(parsed.error.issues),
      };
    }

    const res = updateProductRecord(products, operations, id, parsed.data);
    if (!res.ok) {
      return { ok: false, message: res.message, fieldErrors: res.fieldErrors };
    }

    persist(res.products, res.operations);
    return { ok: true, message: `Updated "${res.product.name}".` };
  };

  const runStockOperation = (raw: {
    productId: string;
    type: StockOperationType;
    quantity: string | number;
    reason: string;
    idempotencyKey: string;
  }): ActionResult => {
    const parsed = stockOperationInputSchema.safeParse(raw);
    if (!parsed.success) {
      return {
        ok: false,
        message: "Please fix the highlighted fields.",
        fieldErrors: extractFieldErrors(parsed.error.issues),
      };
    }

    const res = applyStockOperation(products, operations, parsed.data);
    if (!res.ok) {
      return { ok: false, message: res.message };
    }

    if (res.duplicate) {
      return {
        ok: true,
        message:
          "Duplicate submission prevented — previous operation already recorded.",
      };
    }

    persist(res.products, res.operations);
    const verb =
      res.operation.type === "add"
        ? "Added stock to"
        : res.operation.type === "sale"
          ? "Recorded sale for"
          : "Adjusted stock for";
    return {
      ok: true,
      message: `${verb} "${res.operation.productName}". New stock: ${res.operation.newStock} ${res.operation.unit}.`,
    };
  };

  const resetDemo = () => {
    const fresh = resetDemoState();
    setProducts(fresh.products);
    setOperations(fresh.operations);
  };

  return (
    <InventoryContext.Provider
      value={{
        products,
        operations,
        isHydrated,
        addProduct,
        updateProduct,
        runStockOperation,
        resetDemo,
      }}
    >
      {children}
    </InventoryContext.Provider>
  );
}

export function useInventory() {
  const ctx = useContext(InventoryContext);
  if (!ctx) {
    throw new Error("useInventory must be used within InventoryProvider");
  }
  return ctx;
}

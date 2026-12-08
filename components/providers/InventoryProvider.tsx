"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import type { Product, StockOperation, StockOperationType } from "@/domain/types";
import { applyStockOperation } from "@/domain/inventory/calculations";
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
      const fieldErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? "form");
        if (!fieldErrors[key]) fieldErrors[key] = issue.message;
      }
      return {
        ok: false,
        message: "Please fix the highlighted fields.",
        fieldErrors,
      };
    }

    const duplicateSku = products.some(
      (p) => p.sku.toLowerCase() === parsed.data.sku.toLowerCase()
    );
    if (duplicateSku) {
      return {
        ok: false,
        message: `SKU "${parsed.data.sku}" already exists.`,
        fieldErrors: { sku: "SKU must be unique within the store." },
      };
    }

    const now = new Date().toISOString();
    const newProduct: Product = {
      id: `prod_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      ...parsed.data,
      expiryDate: parsed.data.expiryDate ?? null,
      updatedAt: now,
    };

    const nextProducts = [newProduct, ...products];
    let nextOperations = operations;
    if (newProduct.currentStock > 0) {
      const op: StockOperation = {
        id: `op_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        productId: newProduct.id,
        productName: newProduct.name,
        productSku: newProduct.sku,
        unit: newProduct.unit,
        type: "add",
        quantityDelta: newProduct.currentStock,
        previousStock: 0,
        newStock: newProduct.currentStock,
        reason: "Opening stock on product creation",
        idempotencyKey: `opening_${newProduct.id}`,
        createdAt: now,
      };
      nextOperations = [op, ...operations];
    }

    persist(nextProducts, nextOperations);
    return { ok: true, message: `Added "${newProduct.name}" to inventory.` };
  };

  const updateProduct = (id: string, raw: unknown): ActionResult => {
    const parsed = productInputSchema.safeParse(raw);
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? "form");
        if (!fieldErrors[key]) fieldErrors[key] = issue.message;
      }
      return {
        ok: false,
        message: "Please fix the highlighted fields.",
        fieldErrors,
      };
    }

    const index = products.findIndex((p) => p.id === id);
    if (index === -1) {
      return { ok: false, message: "Product not found." };
    }

    const duplicateSku = products.some(
      (p) =>
        p.id !== id && p.sku.toLowerCase() === parsed.data.sku.toLowerCase()
    );
    if (duplicateSku) {
      return {
        ok: false,
        message: `SKU "${parsed.data.sku}" is already used by another product.`,
        fieldErrors: { sku: "SKU must be unique within the store." },
      };
    }

    const previous = products[index];
    const now = new Date().toISOString();
    const updated: Product = {
      ...previous,
      ...parsed.data,
      expiryDate: parsed.data.expiryDate ?? null,
      updatedAt: now,
    };

    const nextProducts = [...products];
    nextProducts[index] = updated;

    let nextOperations = operations;
    const stockDiff =
      Math.round((updated.currentStock - previous.currentStock) * 1000) / 1000;
    if (stockDiff !== 0) {
      const op: StockOperation = {
        id: `op_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        productId: updated.id,
        productName: updated.name,
        productSku: updated.sku,
        unit: updated.unit,
        type: "adjust",
        quantityDelta: stockDiff,
        previousStock: previous.currentStock,
        newStock: updated.currentStock,
        reason: "Stock updated via Edit Product",
        idempotencyKey: `edit_${updated.id}_${now}`,
        createdAt: now,
      };
      nextOperations = [op, ...operations];
    }

    persist(nextProducts, nextOperations);
    return { ok: true, message: `Updated "${updated.name}".` };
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
      const fieldErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? "form");
        if (!fieldErrors[key]) fieldErrors[key] = issue.message;
      }
      return {
        ok: false,
        message: "Please fix the highlighted fields.",
        fieldErrors,
      };
    }

    const res = applyStockOperation(products, operations, parsed.data);
    if (!res.ok) {
      return { ok: false, message: res.message };
    }

    if (res.duplicate) {
      return {
        ok: true,
        message: "Duplicate submission prevented — previous operation already recorded.",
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

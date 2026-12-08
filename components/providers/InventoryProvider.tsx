"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import type {
  Product,
  PurchaseOrder,
  StockOperation,
  StockOperationType,
} from "@/domain/types";
import {
  applyStockOperation,
  createProductRecord,
  createPurchaseOrderRecord,
  receivePurchaseOrderRecord,
  transitionPurchaseOrderStatus,
  updateProductRecord,
} from "@/domain/inventory/calculations";
import {
  loadDemoState,
  resetDemoState,
  saveDemoState,
} from "@/lib/demo/storage";
import {
  isFirebaseConfigured,
  loadFirebaseSession,
  loadFirebaseStoreState,
  saveFirebaseSession,
  saveFirebaseStoreState,
  type FirebaseSession,
} from "@/lib/firebase/client";
import {
  productInputSchema,
  purchaseOrderInputSchema,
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
  purchaseOrders: PurchaseOrder[];
  isHydrated: boolean;
  session: FirebaseSession | null;
  isFirebaseReady: boolean;
  signInSuccess: (session: FirebaseSession) => Promise<void>;
  signOut: () => void;
  addProduct: (raw: unknown) => ActionResult;
  updateProduct: (id: string, raw: unknown) => ActionResult;
  runStockOperation: (raw: {
    productId: string;
    type: StockOperationType;
    quantity: string | number;
    reason: string;
    idempotencyKey: string;
  }) => ActionResult;
  createPurchaseOrder: (raw: unknown) => ActionResult;
  updatePurchaseOrderStatus: (
    poId: string,
    nextStatus: "ordered" | "cancelled"
  ) => ActionResult;
  receivePurchaseOrder: (poId: string, idempotencyKey: string) => ActionResult;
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

function parseWithSchema<T>(
  schema: { safeParse: (v: unknown) => { success: true; data: T } | { success: false; error: { issues: Array<{ path: (string | number)[]; message: string }> } } },
  raw: unknown
): { ok: true; data: T } | { ok: false; error: ActionResult } {
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      error: {
        ok: false,
        message: "Please fix the highlighted fields.",
        fieldErrors: extractFieldErrors(parsed.error.issues),
      },
    };
  }
  return { ok: true, data: parsed.data };
}

export function InventoryProvider({ children }: { children: React.ReactNode }) {
  const [products, setProducts] = useState<Product[]>([]);
  const [operations, setOperations] = useState<StockOperation[]>([]);
  const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrder[]>([]);
  const [session, setSession] = useState<FirebaseSession | null>(null);
  const [isHydrated, setIsHydrated] = useState(false);
  const isFirebaseReady = isFirebaseConfigured();

  useEffect(() => {
    let active = true;
    async function init() {
      const savedSession = isFirebaseReady ? loadFirebaseSession() : null;
      if (savedSession) {
        if (active) setSession(savedSession);
        const remote = await loadFirebaseStoreState(savedSession);
        if (remote && active) {
          setProducts(remote.products);
          setOperations(remote.operations);
          setPurchaseOrders(remote.purchaseOrders);
          setIsHydrated(true);
          return;
        }
      }
      const loaded = loadDemoState();
      if (active) {
        setProducts(loaded.products);
        setOperations(loaded.operations);
        setPurchaseOrders(loaded.purchaseOrders);
        setIsHydrated(true);
      }
    }
    init();
    return () => {
      active = false;
    };
  }, [isFirebaseReady]);

  const persist = (
    nextProducts: Product[],
    nextOperations: StockOperation[],
    nextOrders: PurchaseOrder[] = purchaseOrders
  ) => {
    setProducts(nextProducts);
    setOperations(nextOperations);
    setPurchaseOrders(nextOrders);
    const nextState = {
      products: nextProducts,
      operations: nextOperations,
      purchaseOrders: nextOrders,
    };
    if (session) {
      void saveFirebaseStoreState(session, nextState);
    } else {
      saveDemoState(nextState);
    }
  };

  const signInSuccess = async (newSession: FirebaseSession) => {
    setSession(newSession);
    const remote = await loadFirebaseStoreState(newSession);
    if (remote) {
      setProducts(remote.products);
      setOperations(remote.operations);
      setPurchaseOrders(remote.purchaseOrders);
    } else {
      await saveFirebaseStoreState(newSession, {
        products,
        operations,
        purchaseOrders,
      });
    }
  };

  const signOut = () => {
    saveFirebaseSession(null);
    setSession(null);
    const loaded = loadDemoState();
    setProducts(loaded.products);
    setOperations(loaded.operations);
    setPurchaseOrders(loaded.purchaseOrders);
  };

  const addProduct = (raw: unknown): ActionResult => {
    const parsed = parseWithSchema(productInputSchema, raw);
    if (!parsed.ok) return parsed.error;

    const res = createProductRecord(products, operations, parsed.data);
    if (!res.ok) {
      return { ok: false, message: res.message, fieldErrors: res.fieldErrors };
    }

    persist(res.products, res.operations);
    return { ok: true, message: `Added "${res.product.name}" to inventory.` };
  };

  const updateProduct = (id: string, raw: unknown): ActionResult => {
    const parsed = parseWithSchema(productInputSchema, raw);
    if (!parsed.ok) return parsed.error;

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
    const parsed = parseWithSchema(stockOperationInputSchema, raw);
    if (!parsed.ok) return parsed.error;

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

  const createPurchaseOrder = (raw: unknown): ActionResult => {
    const parsed = parseWithSchema(purchaseOrderInputSchema, raw);
    if (!parsed.ok) return parsed.error;

    const res = createPurchaseOrderRecord(
      products,
      operations,
      purchaseOrders,
      parsed.data
    );
    if (!res.ok) {
      return { ok: false, message: res.message, fieldErrors: res.fieldErrors };
    }

    persist(res.products, res.operations, res.purchaseOrders);
    return {
      ok: true,
      message: `Created draft ${res.purchaseOrder.poNumber} for "${res.purchaseOrder.productName}".`,
    };
  };

  const updatePurchaseOrderStatus = (
    poId: string,
    nextStatus: "ordered" | "cancelled"
  ): ActionResult => {
    const res = transitionPurchaseOrderStatus(
      products,
      operations,
      purchaseOrders,
      poId,
      nextStatus
    );
    if (!res.ok) {
      return { ok: false, message: res.message };
    }
    persist(res.products, res.operations, res.purchaseOrders);
    return {
      ok: true,
      message: `${res.purchaseOrder.poNumber} marked as ${nextStatus}.`,
    };
  };

  const receivePurchaseOrder = (
    poId: string,
    idempotencyKey: string
  ): ActionResult => {
    const res = receivePurchaseOrderRecord(
      products,
      operations,
      purchaseOrders,
      poId,
      idempotencyKey
    );
    if (!res.ok) {
      return { ok: false, message: res.message };
    }
    if (res.duplicate) {
      return {
        ok: true,
        message: "Duplicate receipt prevented — order already received.",
      };
    }
    persist(res.products, res.operations, res.purchaseOrders);
    return {
      ok: true,
      message: `Received ${res.purchaseOrder.poNumber} (+${res.purchaseOrder.quantityOrdered} ${res.purchaseOrder.unit} added to "${res.purchaseOrder.productName}").`,
    };
  };

  const resetDemo = () => {
    const fresh = resetDemoState();
    setProducts(fresh.products);
    setOperations(fresh.operations);
    setPurchaseOrders(fresh.purchaseOrders);
    if (session) {
      void saveFirebaseStoreState(session, fresh);
    }
  };

  return (
    <InventoryContext.Provider
      value={{
        products,
        operations,
        purchaseOrders,
        isHydrated,
        session,
        isFirebaseReady,
        signInSuccess,
        signOut,
        addProduct,
        updateProduct,
        runStockOperation,
        createPurchaseOrder,
        updatePurchaseOrderStatus,
        receivePurchaseOrder,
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

"use client";

import React, { useEffect, useState } from "react";
import { X } from "lucide-react";
import { ALL_UNITS, type Product, type UnitType } from "@/domain/types";
import { useInventory } from "@/components/providers/InventoryProvider";

interface ProductFormModalProps {
  isOpen: boolean;
  editingProduct: Product | null;
  onClose: () => void;
  onSuccess: (message: string) => void;
}

export function ProductFormModal({
  isOpen,
  editingProduct,
  onClose,
  onSuccess,
}: ProductFormModalProps) {
  const { addProduct, updateProduct } = useInventory();

  const [name, setName] = useState("");
  const [sku, setSku] = useState("");
  const [category, setCategory] = useState("");
  const [unit, setUnit] = useState<UnitType>("piece");
  const [sellingPrice, setSellingPrice] = useState("0");
  const [purchaseCost, setPurchaseCost] = useState("0");
  const [currentStock, setCurrentStock] = useState("0");
  const [reorderThreshold, setReorderThreshold] = useState("5");
  const [expiryDate, setExpiryDate] = useState("");

  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!isOpen) return;
    setFormError(null);
    setFieldErrors({});
    if (editingProduct) {
      setName(editingProduct.name);
      setSku(editingProduct.sku);
      setCategory(editingProduct.category);
      setUnit(editingProduct.unit);
      setSellingPrice(String(editingProduct.sellingPrice));
      setPurchaseCost(String(editingProduct.purchaseCost));
      setCurrentStock(String(editingProduct.currentStock));
      setReorderThreshold(String(editingProduct.reorderThreshold));
      setExpiryDate(editingProduct.expiryDate ?? "");
    } else {
      setName("");
      setSku("");
      setCategory("");
      setUnit("piece");
      setSellingPrice("");
      setPurchaseCost("");
      setCurrentStock("0");
      setReorderThreshold("5");
      setExpiryDate("");
    }
  }, [isOpen, editingProduct]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFieldErrors({});

    const payload = {
      name,
      sku,
      category,
      unit,
      sellingPrice,
      purchaseCost,
      currentStock,
      reorderThreshold,
      expiryDate: expiryDate || null,
    };

    const result = editingProduct
      ? updateProduct(editingProduct.id, payload)
      : addProduct(payload);

    if (!result.ok) {
      setFormError(result.message);
      setFieldErrors(result.fieldErrors ?? {});
      return;
    }

    onSuccess(result.message);
    onClose();
  };

  const renderError = (field: string) =>
    fieldErrors[field] ? (
      <p id={`${field}-error`} className="mt-1 text-xs text-red-700" role="alert">
        {fieldErrors[field]}
      </p>
    ) : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-modal-title"
    >
      <div className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-lg overflow-hidden my-auto">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 id="product-modal-title" className="text-lg font-semibold text-slate-900">
            {editingProduct ? "Edit Product" : "Add New Product"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close product dialog"
            className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4" noValidate>
          {formError && (
            <div
              role="alert"
              className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-900"
            >
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="prod-name" className="block text-xs font-semibold text-slate-700 mb-1">
                Product Name *
              </label>
              <input
                id="prod-name"
                type="text"
                autoFocus
                value={name}
                onChange={(e) => setName(e.target.value)}
                aria-invalid={Boolean(fieldErrors.name)}
                aria-describedby={fieldErrors.name ? "name-error" : undefined}
                placeholder="e.g. Fresh Whole Milk 500ml"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                required
              />
              {renderError("name")}
            </div>

            <div>
              <label htmlFor="prod-sku" className="block text-xs font-semibold text-slate-700 mb-1">
                SKU *
              </label>
              <input
                id="prod-sku"
                type="text"
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                aria-invalid={Boolean(fieldErrors.sku)}
                aria-describedby={fieldErrors.sku ? "sku-error" : undefined}
                placeholder="e.g. DAIRY-005"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                required
              />
              {renderError("sku")}
            </div>

            <div>
              <label htmlFor="prod-category" className="block text-xs font-semibold text-slate-700 mb-1">
                Category *
              </label>
              <input
                id="prod-category"
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                aria-invalid={Boolean(fieldErrors.category)}
                aria-describedby={fieldErrors.category ? "category-error" : undefined}
                placeholder="e.g. Dairy, Staples"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                required
              />
              {renderError("category")}
            </div>

            <div>
              <label htmlFor="prod-unit" className="block text-xs font-semibold text-slate-700 mb-1">
                Unit *
              </label>
              <select
                id="prod-unit"
                value={unit}
                onChange={(e) => setUnit(e.target.value as UnitType)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                {ALL_UNITS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
              {renderError("unit")}
            </div>

            <div>
              <label htmlFor="prod-expiry" className="block text-xs font-semibold text-slate-700 mb-1">
                Expiry Date (Optional)
              </label>
              <input
                id="prod-expiry"
                type="date"
                value={expiryDate}
                onChange={(e) => setExpiryDate(e.target.value)}
                aria-invalid={Boolean(fieldErrors.expiryDate)}
                aria-describedby={fieldErrors.expiryDate ? "expiryDate-error" : undefined}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
              {renderError("expiryDate")}
            </div>

            <div>
              <label htmlFor="prod-cost" className="block text-xs font-semibold text-slate-700 mb-1">
                Purchase Cost (₹) *
              </label>
              <input
                id="prod-cost"
                type="number"
                step="0.01"
                min="0"
                value={purchaseCost}
                onChange={(e) => setPurchaseCost(e.target.value)}
                aria-invalid={Boolean(fieldErrors.purchaseCost)}
                aria-describedby={fieldErrors.purchaseCost ? "purchaseCost-error" : undefined}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-600"
                required
              />
              {renderError("purchaseCost")}
            </div>

            <div>
              <label htmlFor="prod-price" className="block text-xs font-semibold text-slate-700 mb-1">
                Selling Price (₹) *
              </label>
              <input
                id="prod-price"
                type="number"
                step="0.01"
                min="0"
                value={sellingPrice}
                onChange={(e) => setSellingPrice(e.target.value)}
                aria-invalid={Boolean(fieldErrors.sellingPrice)}
                aria-describedby={fieldErrors.sellingPrice ? "sellingPrice-error" : undefined}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-600"
                required
              />
              {renderError("sellingPrice")}
            </div>

            <div>
              <label htmlFor="prod-stock" className="block text-xs font-semibold text-slate-700 mb-1">
                Current Stock *
              </label>
              <input
                id="prod-stock"
                type="number"
                step="any"
                min="0"
                value={currentStock}
                onChange={(e) => setCurrentStock(e.target.value)}
                aria-invalid={Boolean(fieldErrors.currentStock)}
                aria-describedby={fieldErrors.currentStock ? "currentStock-error" : undefined}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-600"
                required
              />
              {renderError("currentStock")}
            </div>

            <div>
              <label htmlFor="prod-reorder" className="block text-xs font-semibold text-slate-700 mb-1">
                Reorder Threshold *
              </label>
              <input
                id="prod-reorder"
                type="number"
                step="any"
                min="0"
                value={reorderThreshold}
                onChange={(e) => setReorderThreshold(e.target.value)}
                aria-invalid={Boolean(fieldErrors.reorderThreshold)}
                aria-describedby={fieldErrors.reorderThreshold ? "reorderThreshold-error" : undefined}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-600"
                required
              />
              {renderError("reorderThreshold")}
            </div>
          </div>

          <div className="pt-2 flex items-center justify-end gap-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              {editingProduct ? "Save Changes" : "Add Product"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

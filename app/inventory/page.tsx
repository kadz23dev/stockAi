"use client";

import React, { useMemo, useState } from "react";
import { Plus, Search, Pencil, PackageOpen, Eye, Download } from "lucide-react";
import type { Product, StockStatus } from "@/domain/types";
import {
  getExpiryStatus,
  getLocalDateString,
  getStockStatus,
  productsToCsv,
} from "@/domain/inventory/calculations";
import { useInventory } from "@/components/providers/InventoryProvider";
import {
  ExpiryStatusBadge,
  StockStatusBadge,
} from "@/components/ui/StatusBadge";
import { ProductFormModal } from "@/components/inventory/ProductFormModal";
import { ProductDetailModal } from "@/components/inventory/ProductDetailModal";
import { downloadCsvFile } from "@/lib/utils/download";
import { formatCurrency } from "@/lib/utils/format";

const PAGE_SIZE = 25;

export default function InventoryPage() {
  const { products, operations, isHydrated } = useInventory();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | StockStatus>("all");
  const [page, setPage] = useState(1);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [detailProduct, setDetailProduct] = useState<Product | null>(null);
  const [bannerMessage, setBannerMessage] = useState<string | null>(null);

  const todayStr = getLocalDateString();

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      const matchesQuery =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q);
      const status = getStockStatus(p);
      const matchesStatus = statusFilter === "all" || status === statusFilter;
      return matchesQuery && matchesStatus;
    });
  }, [products, search, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedProducts = useMemo(
    () =>
      filteredProducts.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [filteredProducts, safePage]
  );

  const openAdd = () => {
    setEditingProduct(null);
    setModalOpen(true);
  };

  const openEdit = (product: Product) => {
    setEditingProduct(product);
    setModalOpen(true);
  };

  const handleExportCsv = () => {
    const csv = productsToCsv(filteredProducts, todayStr);
    downloadCsvFile(`stockmind-inventory-${todayStr}.csv`, csv);
  };

  if (!isHydrated) {
    return (
      <div className="space-y-4" aria-busy="true" aria-label="Loading inventory">
        <div className="h-8 w-48 bg-slate-200 rounded animate-pulse" />
        <div className="h-64 bg-white border border-slate-200 rounded-xl animate-pulse" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Inventory Catalog
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Track products, pricing, reorder thresholds, and expiry dates.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredProducts.length === 0}
            className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 text-sm font-medium rounded-lg border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg bg-blue-700 text-white hover:bg-blue-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            Add Product
          </button>
        </div>
      </div>

      {bannerMessage && (
        <div
          role="status"
          className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-sm font-medium text-emerald-900 flex items-center justify-between"
        >
          <span>{bannerMessage}</span>
          <button
            type="button"
            onClick={() => setBannerMessage(null)}
            className="text-xs underline ml-4"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Search and Filter Controls */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <label htmlFor="inventory-search" className="sr-only">
            Search products by name, SKU, or category
          </label>
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            id="inventory-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by product name, SKU, or category..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>

        <div className="sm:w-52">
          <label htmlFor="status-filter" className="sr-only">
            Filter by stock status
          </label>
          <select
            id="status-filter"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as "all" | StockStatus)
            }
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
          >
            <option value="all">All stock statuses</option>
            <option value="healthy">Healthy</option>
            <option value="low_stock">Low stock</option>
            <option value="out_of_stock">Out of stock</option>
          </select>
        </div>
      </div>

      {/* Empty State */}
      {filteredProducts.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center shadow-sm">
          <PackageOpen className="w-10 h-10 text-slate-400 mx-auto mb-3" aria-hidden="true" />
          <h2 className="text-base font-semibold text-slate-900">
            {products.length === 0 ? "No products in inventory" : "No matching products"}
          </h2>
          <p className="text-sm text-slate-600 mt-1 max-w-md mx-auto">
            {products.length === 0
              ? "Add your first grocery product to begin tracking stock levels and alerts."
              : "Try clearing your search query or changing the stock status filter."}
          </p>
          {products.length === 0 && (
            <button
              type="button"
              onClick={openAdd}
              className="mt-4 inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-blue-700 text-white hover:bg-blue-800"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              Add First Product
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden md:block bg-white border border-slate-200 rounded-xl shadow-sm overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <caption className="sr-only">
                Store inventory catalog with stock levels, thresholds, expiry, and pricing
              </caption>
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600 uppercase tracking-wider">
                  <th scope="col" className="py-3.5 px-4">Product / SKU</th>
                  <th scope="col" className="py-3.5 px-4">Category</th>
                  <th scope="col" className="py-3.5 px-4 text-right">Stock</th>
                  <th scope="col" className="py-3.5 px-4 text-right">Threshold</th>
                  <th scope="col" className="py-3.5 px-4">Status</th>
                  <th scope="col" className="py-3.5 px-4">Expiry</th>
                  <th scope="col" className="py-3.5 px-4 text-right">Cost / Price</th>
                  <th scope="col" className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {pagedProducts.map((p) => {
                  const stockStatus = getStockStatus(p);
                  const expiryStatus = getExpiryStatus(p.expiryDate, todayStr);
                  return (
                    <tr key={p.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-4">
                        <div className="font-medium text-slate-900">{p.name}</div>
                        <div className="text-xs text-slate-500">{p.sku}</div>
                      </td>
                      <td className="py-3.5 px-4 text-slate-700">{p.category}</td>
                      <td className="py-3.5 px-4 text-right font-semibold tabular-nums text-slate-900">
                        {p.currentStock} {p.unit}
                      </td>
                      <td className="py-3.5 px-4 text-right tabular-nums text-slate-600">
                        {p.reorderThreshold} {p.unit}
                      </td>
                      <td className="py-3.5 px-4">
                        <StockStatusBadge status={stockStatus} />
                      </td>
                      <td className="py-3.5 px-4">
                        <ExpiryStatusBadge
                          status={expiryStatus}
                          expiryDate={p.expiryDate}
                        />
                      </td>
                      <td className="py-3.5 px-4 text-right tabular-nums text-slate-700">
                        <div>{formatCurrency(p.purchaseCost)}</div>
                        <div className="text-xs text-slate-600">
                          Sell: {formatCurrency(p.sellingPrice)}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setDetailProduct(p)}
                            aria-label={`View details for ${p.name}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                          >
                            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                            Details
                          </button>
                          <button
                            type="button"
                            onClick={() => openEdit(p)}
                            aria-label={`Edit ${p.name}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                          >
                            <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                            Edit
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Card List */}
          <div className="md:hidden space-y-3">
            {pagedProducts.map((p) => {
              const stockStatus = getStockStatus(p);
              const expiryStatus = getExpiryStatus(p.expiryDate, todayStr);
              return (
                <div
                  key={p.id}
                  className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-semibold text-slate-900 text-sm">
                        {p.name}
                      </h3>
                      <p className="text-xs text-slate-500">
                        {p.sku} · {p.category}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setDetailProduct(p)}
                        aria-label={`View details for ${p.name}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 rounded-md"
                      >
                        <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                        Details
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(p)}
                        aria-label={`Edit ${p.name}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 rounded-md"
                      >
                        <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                        Edit
                      </button>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <StockStatusBadge status={stockStatus} />
                    <ExpiryStatusBadge
                      status={expiryStatus}
                      expiryDate={p.expiryDate}
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 text-xs">
                    <div>
                      <span className="text-slate-500 block">Stock</span>
                      <span className="font-semibold tabular-nums text-slate-900">
                        {p.currentStock} {p.unit}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Reorder at</span>
                      <span className="font-medium tabular-nums text-slate-700">
                        {p.reorderThreshold} {p.unit}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Sell Price</span>
                      <span className="font-medium tabular-nums text-slate-700">
                        ₹{p.sellingPrice.toFixed(2)}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {totalPages > 1 && (
            <nav
              aria-label="Inventory pagination"
              className="flex items-center justify-between bg-white border border-slate-200 rounded-xl px-4 py-3 text-xs text-slate-700"
            >
              <span>
                Page {safePage} of {totalPages} ({filteredProducts.length} items)
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="px-3 py-1.5 rounded-md border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-50"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="px-3 py-1.5 rounded-md border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-50"
                >
                  Next
                </button>
              </div>
            </nav>
          )}
        </>
      )}

      <ProductFormModal
        isOpen={modalOpen}
        editingProduct={editingProduct}
        onClose={() => setModalOpen(false)}
        onSuccess={(msg) => setBannerMessage(msg)}
      />

      <ProductDetailModal
        product={detailProduct}
        operations={operations}
        onClose={() => setDetailProduct(null)}
        onEdit={(prod) => openEdit(prod)}
      />
    </div>
  );
}

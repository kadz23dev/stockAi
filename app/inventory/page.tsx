"use client";

import React, { useMemo, useState } from "react";
import { Plus, Search, PackageOpen, Download } from "lucide-react";
import type { Product, StockStatus } from "@/domain/types";
import {
  getLocalDateString,
  getStockStatus,
  productsToCsv,
} from "@/domain/inventory/calculations";
import { useInventory } from "@/components/providers/InventoryProvider";
import { ProductFormModal } from "@/components/inventory/ProductFormModal";
import { ProductDetailModal } from "@/components/inventory/ProductDetailModal";
import { InventoryTable } from "@/components/inventory/InventoryTable";
import { FeedbackBanner } from "@/components/ui/FeedbackBanner";
import { LoadingSkeleton } from "@/components/ui/LoadingSkeleton";
import { downloadCsvFile } from "@/lib/utils/download";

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
    () => filteredProducts.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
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

  if (!isHydrated) {
    return <LoadingSkeleton label="Loading inventory" />;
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
            onClick={() =>
              downloadCsvFile(
                `stockmind-inventory-${todayStr}.csv`,
                productsToCsv(filteredProducts, todayStr)
              )
            }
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
        <FeedbackBanner
          ok={true}
          message={bannerMessage}
          onDismiss={() => setBannerMessage(null)}
        />
      )}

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
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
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
            onChange={(e) => {
              setStatusFilter(e.target.value as "all" | StockStatus);
              setPage(1);
            }}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
          >
            <option value="all">All stock statuses</option>
            <option value="healthy">Healthy</option>
            <option value="low_stock">Low stock</option>
            <option value="out_of_stock">Out of stock</option>
          </select>
        </div>
      </div>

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
          <InventoryTable
            products={pagedProducts}
            todayStr={todayStr}
            onViewDetails={(p) => setDetailProduct(p)}
            onEdit={openEdit}
          />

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
        onEdit={openEdit}
      />
    </div>
  );
}

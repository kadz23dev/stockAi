import { z } from "zod";
import { ALL_UNITS, DISCRETE_UNITS, type UnitType } from "@/domain/types";

export function isDiscreteUnit(unit: UnitType): boolean {
  return (DISCRETE_UNITS as readonly string[]).includes(unit);
}

export function hasValidPrecision(value: number, unit: UnitType): boolean {
  if (!Number.isFinite(value)) return false;
  if (isDiscreteUnit(unit)) {
    return Number.isInteger(value);
  }
  const scaled = Math.round(value * 1000);
  return Math.abs(scaled - value * 1000) < 1e-6;
}

export const unitSchema = z.enum(ALL_UNITS, {
  errorMap: () => ({ message: "Select a valid unit." }),
});

export const productInputSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Product name must be at least 2 characters.")
      .max(120, "Product name must be 120 characters or fewer."),
    sku: z
      .string()
      .trim()
      .min(2, "SKU must be at least 2 characters.")
      .max(40, "SKU must be 40 characters or fewer.")
      .regex(
        /^[A-Za-z0-9_-]+$/,
        "SKU may only contain letters, numbers, hyphens, and underscores."
      ),
    category: z
      .string()
      .trim()
      .min(2, "Category is required.")
      .max(60, "Category must be 60 characters or fewer."),
    unit: unitSchema,
    sellingPrice: z.coerce
      .number()
      .finite()
      .min(0, "Selling price cannot be negative."),
    purchaseCost: z.coerce
      .number()
      .finite()
      .min(0, "Purchase cost cannot be negative."),
    currentStock: z.coerce
      .number()
      .finite()
      .min(0, "Current stock cannot be negative."),
    reorderThreshold: z.coerce
      .number()
      .finite()
      .min(0, "Reorder threshold cannot be negative."),
    expiryDate: z
      .string()
      .trim()
      .optional()
      .nullable()
      .transform((val) => (val && val.length > 0 ? val : null))
      .refine(
        (val) => val === null || /^\d{4}-\d{2}-\d{2}$/.test(val),
        "Expiry date must be in YYYY-MM-DD format."
      ),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (!hasValidPrecision(data.currentStock, data.unit)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["currentStock"],
        message: isDiscreteUnit(data.unit)
          ? `Discrete unit "${data.unit}" requires an integer quantity.`
          : `Measured unit "${data.unit}" supports at most 3 decimal places.`,
      });
    }
    if (!hasValidPrecision(data.reorderThreshold, data.unit)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["reorderThreshold"],
        message: isDiscreteUnit(data.unit)
          ? `Discrete unit "${data.unit}" requires an integer threshold.`
          : `Measured unit "${data.unit}" supports at most 3 decimal places.`,
      });
    }
  });

export type ProductInput = z.infer<typeof productInputSchema>;

export const stockOperationInputSchema = z.object({
  productId: z.string().min(1, "Select a product."),
  type: z.enum(["add", "sale", "adjust"]),
  quantity: z.coerce
    .number()
    .finite("Enter a valid number.")
    .refine((val) => val !== 0, "Quantity cannot be zero."),
  reason: z.string().trim().max(200, "Reason must be 200 characters or fewer."),
  idempotencyKey: z.string().min(1, "Idempotency key is required."),
});

export type StockOperationInput = z.infer<typeof stockOperationInputSchema>;

export const purchaseOrderInputSchema = z.object({
  supplierName: z
    .string()
    .trim()
    .min(2, "Supplier name must be at least 2 characters.")
    .max(100, "Supplier name must be 100 characters or fewer."),
  productId: z.string().min(1, "Select a product."),
  quantityOrdered: z.coerce
    .number()
    .finite("Enter a valid quantity.")
    .positive("Order quantity must be greater than zero."),
  unitCost: z.coerce
    .number()
    .finite("Enter a valid unit cost.")
    .min(0, "Unit cost cannot be negative."),
  expectedDeliveryDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Expected delivery date must be YYYY-MM-DD."),
});

export type PurchaseOrderInput = z.infer<typeof purchaseOrderInputSchema>;

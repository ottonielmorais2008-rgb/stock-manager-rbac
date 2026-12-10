import type { Movement, Product } from "../src/lib/types";

export function product(overrides: Partial<Product> = {}): Product {
  return {
    id: 1,
    sku: "FLR-STR",
    name: "Strong white bread flour",
    category: "Dry goods",
    unit: "kg",
    quantity: 18,
    lowStockThreshold: 25,
    updatedAt: "2026-12-10T08:00:00.000Z",
    ...overrides,
  };
}

export function movement(overrides: Partial<Movement> = {}): Movement {
  return {
    id: 1,
    productId: 1,
    productSku: "FLR-STR",
    productName: "Strong white bread flour",
    change: -2,
    quantityAfter: 16,
    reason: "sale",
    note: null,
    createdBy: "staff-id",
    createdByName: "Sam (staff)",
    createdAt: "2026-12-10T09:30:00.000Z",
    ...overrides,
  };
}

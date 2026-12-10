import type { MovementInput, Product, ProductInput } from "./types";

export function isLowStock(product: Pick<Product, "quantity" | "lowStockThreshold">): boolean {
  return product.quantity <= product.lowStockThreshold;
}

/** Products at or below their threshold, furthest below it first. */
export function lowStockProducts(products: Product[]): Product[] {
  return products
    .filter(isLowStock)
    .sort((a, b) => a.quantity - a.lowStockThreshold - (b.quantity - b.lowStockThreshold) || a.name.localeCompare(b.name));
}

export type FieldErrors<T> = Partial<Record<keyof T, string>>;

export function validateProduct(input: ProductInput): FieldErrors<ProductInput> {
  const errors: FieldErrors<ProductInput> = {};
  if (!/^[A-Z0-9-]{2,20}$/.test(input.sku)) {
    errors.sku = "Enter a SKU of 2 to 20 capital letters, numbers or hyphens, like FLR-STR";
  }
  if (!input.name.trim()) errors.name = "Enter a product name";
  else if (input.name.trim().length > 80) errors.name = "Product name must be 80 characters or fewer";
  if (!input.category.trim()) errors.category = "Enter a category";
  if (!input.unit.trim()) errors.unit = "Enter a unit, like kg or each";
  if (!Number.isInteger(input.lowStockThreshold) || input.lowStockThreshold < 0 || input.lowStockThreshold > 100000) {
    errors.lowStockThreshold = "Enter a whole number from 0 to 100,000";
  }
  return errors;
}

export function validateMovement(input: MovementInput, product: Product | undefined): FieldErrors<MovementInput> {
  const errors: FieldErrors<MovementInput> = {};
  if (!product) errors.productId = "Choose a product";
  if (!Number.isInteger(input.change) || input.change === 0 || Math.abs(input.change) > 10000) {
    errors.change = "Enter a whole number from 1 to 10,000";
  } else if (product && product.quantity + input.change < 0) {
    errors.change = `Only ${product.quantity} ${product.unit} in stock`;
  }
  if (input.note.length > 200) errors.note = "Note must be 200 characters or fewer";
  return errors;
}

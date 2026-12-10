import { describe, expect, it } from "vitest";
import { isLowStock, lowStockProducts, validateMovement, validateProduct } from "../src/lib/stock";
import { product } from "./fixtures";

const validInput = { sku: "EGG-FR", name: "Free-range eggs", category: "Chilled", unit: "tray", lowStockThreshold: 4 };

describe("isLowStock", () => {
  it("is true at or below the threshold and false above it", () => {
    expect(isLowStock({ quantity: 4, lowStockThreshold: 4 })).toBe(true);
    expect(isLowStock({ quantity: 3, lowStockThreshold: 4 })).toBe(true);
    expect(isLowStock({ quantity: 5, lowStockThreshold: 4 })).toBe(false);
  });

  it("treats a zero threshold as an alert only when empty", () => {
    expect(isLowStock({ quantity: 0, lowStockThreshold: 0 })).toBe(true);
    expect(isLowStock({ quantity: 1, lowStockThreshold: 0 })).toBe(false);
  });
});

describe("lowStockProducts", () => {
  it("keeps only low products, furthest below the threshold first", () => {
    const list = [
      product({ id: 1, name: "Flour", quantity: 18, lowStockThreshold: 25 }),
      product({ id: 2, name: "Sugar", quantity: 15, lowStockThreshold: 8 }),
      product({ id: 3, name: "Boxes", quantity: 35, lowStockThreshold: 50 }),
      product({ id: 4, name: "Eggs", quantity: 3, lowStockThreshold: 4 }),
    ];
    expect(lowStockProducts(list).map((p) => p.name)).toEqual(["Boxes", "Flour", "Eggs"]);
  });
});

describe("validateProduct", () => {
  it("accepts a valid product", () => {
    expect(validateProduct(validInput)).toEqual({});
  });

  it("rejects bad SKUs, blank fields and out-of-range thresholds", () => {
    const errors = validateProduct({ sku: "egg fr", name: " ", category: "", unit: "", lowStockThreshold: -1 });
    expect(Object.keys(errors).sort()).toEqual(["category", "lowStockThreshold", "name", "sku", "unit"]);
    expect(validateProduct({ ...validInput, lowStockThreshold: 1.5 }).lowStockThreshold).toBeDefined();
    expect(validateProduct({ ...validInput, name: "x".repeat(81) }).name).toMatch(/80 characters/);
  });
});

describe("validateMovement", () => {
  const flour = product({ quantity: 18 });

  it("accepts stock in and stock out within what is available", () => {
    expect(validateMovement({ productId: 1, change: 10, reason: "delivery", note: "" }, flour)).toEqual({});
    expect(validateMovement({ productId: 1, change: -18, reason: "sale", note: "" }, flour)).toEqual({});
  });

  it("blocks taking out more than is in stock", () => {
    expect(validateMovement({ productId: 1, change: -19, reason: "sale", note: "" }, flour).change).toBe("Only 18 kg in stock");
  });

  it("requires a product, a non-zero whole number and a short note", () => {
    const errors = validateMovement({ productId: 0, change: 0, reason: "sale", note: "x".repeat(201) }, undefined);
    expect(Object.keys(errors).sort()).toEqual(["change", "note", "productId"]);
    expect(validateMovement({ productId: 1, change: 10001, reason: "delivery", note: "" }, flour).change).toBeDefined();
  });
});

import { describe, expect, it } from "vitest";
import { NO_PERMISSION, friendlyError, toProductRow } from "../src/lib/api";

describe("friendlyError", () => {
  it("maps Postgres error codes to plain-English messages", () => {
    expect(friendlyError({ code: "42501", message: "new row violates row-level security policy" }).message).toBe(NO_PERMISSION);
    expect(friendlyError({ code: "23505", message: "duplicate key" }).message).toMatch(/SKU already exists/);
    expect(friendlyError({ code: "23514", message: "Not enough stock: Eggs has 3 tray" }).message).toBe("Not enough stock: Eggs has 3 tray");
    expect(friendlyError({ code: "23514", message: "violates check constraint" }).message).toBe("That value isn't allowed.");
    expect(friendlyError({ code: "P0002", message: "Product 9 not found" }).message).toMatch(/no longer exists/);
  });

  it("falls back to the original message", () => {
    expect(friendlyError({ message: "Network down" }).message).toBe("Network down");
  });
});

describe("toProductRow", () => {
  it("trims text and maps to database column names", () => {
    expect(toProductRow({ sku: "EGG-FR", name: " Eggs ", category: " Chilled", unit: "tray ", lowStockThreshold: 4 })).toEqual({
      sku: "EGG-FR",
      name: "Eggs",
      category: "Chilled",
      unit: "tray",
      low_stock_threshold: 4,
    });
  });
});

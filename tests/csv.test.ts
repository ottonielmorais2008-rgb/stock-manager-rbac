import { describe, expect, it } from "vitest";
import { csvCell, movementsCsv, productsCsv } from "../src/lib/csv";
import { movement, product } from "./fixtures";

describe("csvCell", () => {
  it("quotes commas, quotes and new lines", () => {
    expect(csvCell("plain")).toBe("plain");
    expect(csvCell("a,b")).toBe('"a,b"');
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell("line\nbreak")).toBe('"line\nbreak"');
  });

  it("neutralises spreadsheet formulas but keeps negative numbers", () => {
    expect(csvCell("=HYPERLINK(\"x\")")).toBe("\"'=HYPERLINK(\"\"x\"\")\"");
    expect(csvCell("@SUM(A1)")).toBe("'@SUM(A1)");
    expect(csvCell(-5)).toBe("-5");
  });

  it("writes empty cells for null and undefined", () => {
    expect(csvCell(null)).toBe("");
    expect(csvCell(undefined)).toBe("");
  });
});

describe("CSV exports", () => {
  it("exports products with a header and a low-stock flag", () => {
    const csv = productsCsv([product(), product({ id: 2, sku: "SUG-CST", name: "Caster sugar", quantity: 15, lowStockThreshold: 8 })]);
    const lines = csv.trimEnd().split("\r\n");
    expect(lines[0]).toBe("SKU,Name,Category,Unit,Quantity,Low-stock threshold,Low stock,Last updated (UTC)");
    expect(lines[1]).toBe("FLR-STR,Strong white bread flour,Dry goods,kg,18,25,yes,2026-12-10T08:00:00.000Z");
    expect(lines[2]).toContain(",no,");
    expect(lines).toHaveLength(3);
  });

  it("exports movements with who recorded them", () => {
    const csv = movementsCsv([movement({ note: "Croissants, batch 2" })]);
    expect(csv.split("\r\n")[1]).toBe('2026-12-10T09:30:00.000Z,FLR-STR,Strong white bread flour,-2,16,sale,"Croissants, batch 2",Sam (staff)');
  });
});

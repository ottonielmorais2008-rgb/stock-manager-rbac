import type { Movement, Product } from "./types";

/** Quote a CSV cell and neutralise spreadsheet formulas (CSV injection). */
export function csvCell(value: string | number | null | undefined): string {
  let text = value === null || value === undefined ? "" : String(value);
  if (typeof value === "string" && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toCsv(header: string[], rows: (string | number | null)[][]): string {
  return [header, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n") + "\r\n";
}

export function productsCsv(products: Product[]): string {
  return toCsv(
    ["SKU", "Name", "Category", "Unit", "Quantity", "Low-stock threshold", "Low stock", "Last updated (UTC)"],
    products.map((p) => [p.sku, p.name, p.category, p.unit, p.quantity, p.lowStockThreshold, p.quantity <= p.lowStockThreshold ? "yes" : "no", p.updatedAt]),
  );
}

export function movementsCsv(movements: Movement[]): string {
  return toCsv(
    ["Date (UTC)", "SKU", "Product", "Change", "Stock after", "Reason", "Note", "Recorded by"],
    movements.map((m) => [m.createdAt, m.productSku, m.productName, m.change, m.quantityAfter, m.reason, m.note, m.createdByName]),
  );
}

export function downloadCsv(filename: string, csv: string): void {
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

import type { Product } from "../lib/types";

export function LowStockAlerts({ products }: { products: Product[] }) {
  return (
    <section aria-labelledby="alerts-heading" className={`card alerts${products.length ? " has-alerts" : ""}`}>
      <h2 id="alerts-heading">
        Low-stock alerts{products.length > 0 && <span className="count"> ({products.length})</span>}
      </h2>
      {products.length === 0 ? (
        <p>Everything is above its low-stock threshold.</p>
      ) : (
        <ul>
          {products.map((p) => (
            <li key={p.id}>
              <strong>{p.name}</strong>: {p.quantity} {p.unit} left (alert at {p.lowStockThreshold})
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

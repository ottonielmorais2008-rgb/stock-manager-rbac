import { isLowStock } from "../lib/stock";
import type { Product } from "../lib/types";

interface Props {
  products: Product[];
  isOwner: boolean;
  onEdit: (product: Product) => void;
  onDelete: (product: Product) => void;
}

export function ProductTable({ products, isOwner, onEdit, onDelete }: Props) {
  return (
    <section aria-labelledby="products-heading" className="card">
      <h2 id="products-heading">Products</h2>
      {products.length === 0 ? (
        <p>No products yet.</p>
      ) : (
        <div className="table-wrap" tabIndex={0} role="region" aria-label="Products table">
          <table>
            <caption className="visually-hidden">Products, quantities and low-stock thresholds</caption>
            <thead>
              <tr>
                <th scope="col">SKU</th>
                <th scope="col">Product</th>
                <th scope="col">Category</th>
                <th scope="col" className="num">In stock</th>
                <th scope="col" className="num">Alert at</th>
                <th scope="col">Status</th>
                {isOwner && <th scope="col">Actions</th>}
              </tr>
            </thead>
            <tbody>
              {products.map((p) => {
                const low = isLowStock(p);
                return (
                  <tr key={p.id}>
                    <td>
                      <code>{p.sku}</code>
                    </td>
                    <th scope="row">{p.name}</th>
                    <td>{p.category}</td>
                    <td className="num">
                      {p.quantity} {p.unit}
                    </td>
                    <td className="num">{p.lowStockThreshold}</td>
                    <td>
                      <span className={`status ${low ? "status-low" : "status-ok"}`}>{low ? "Low stock" : "OK"}</span>
                    </td>
                    {isOwner && (
                      <td className="actions">
                        <button type="button" className="button small secondary" onClick={() => onEdit(p)}>
                          Edit<span className="visually-hidden"> {p.name}</span>
                        </button>
                        <button type="button" className="button small danger" onClick={() => onDelete(p)}>
                          Delete<span className="visually-hidden"> {p.name}</span>
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

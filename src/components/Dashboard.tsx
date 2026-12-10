import { useCallback, useEffect, useRef, useState } from "react";
import type { StockApi } from "../lib/api";
import { downloadCsv, movementsCsv, productsCsv } from "../lib/csv";
import { lowStockProducts } from "../lib/stock";
import type { Movement, Product, Profile } from "../lib/types";
import { LowStockAlerts } from "./LowStockAlerts";
import { MovementForm } from "./MovementForm";
import { MovementHistory } from "./MovementHistory";
import { ProductForm } from "./ProductForm";
import { ProductTable } from "./ProductTable";

interface Props {
  api: StockApi;
  profile: Profile;
  download?: typeof downloadCsv;
}

export function Dashboard({ api, profile, download = downloadCsv }: Props) {
  const [products, setProducts] = useState<Product[]>([]);
  const [movements, setMovements] = useState<Movement[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState("");
  const [editing, setEditing] = useState<Product | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const isOwner = profile.role === "owner";

  const refresh = useCallback(async () => {
    try {
      const [p, m] = await Promise.all([api.listProducts(), api.listMovements()]);
      setProducts(p);
      setMovements(m);
      setLoadError(null);
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : "Could not load stock");
    } finally {
      setLoading(false);
    }
  }, [api]);

  useEffect(() => {
    headingRef.current?.focus();
    void refresh();
  }, [refresh]);

  const announce = async (message: string) => {
    await refresh();
    setStatus(message);
  };

  const remove = async (product: Product) => {
    if (!window.confirm(`Delete ${product.name}? Its movement history is kept.`)) return;
    try {
      await api.deleteProduct(product.id);
      if (editing?.id === product.id) setEditing(null);
      await announce(`Deleted ${product.name}.`);
    } catch (e) {
      setStatus(e instanceof Error ? e.message : "Could not delete the product.");
    }
  };

  const today = new Date().toISOString().slice(0, 10);

  return (
    <>
      <h1 ref={headingRef} tabIndex={-1}>
        Stock overview
      </h1>
      <p className="lead">
        {isOwner
          ? "You are signed in as the owner. You can add, edit and delete products, set low-stock thresholds and record movements."
          : "You are signed in as staff. You can record stock coming in and going out. Only the owner can change products and thresholds."}
      </p>

      <div className={status ? "notice success" : "visually-hidden"} role="status">
        {status}
      </div>

      {loadError && (
        <div className="notice error" role="alert">
          <p>{loadError}</p>
          <button type="button" className="button secondary" onClick={() => void refresh()}>
            Try again
          </button>
        </div>
      )}

      {loading ? (
        <p>Loading stock…</p>
      ) : (
        <>
          <LowStockAlerts products={lowStockProducts(products)} />

          <div className="grid">
            <MovementForm api={api} products={products} onRecorded={announce} />
            {isOwner && (
              <ProductForm
                key={editing?.id ?? "new"}
                api={api}
                product={editing}
                onSaved={async (message) => {
                  setEditing(null);
                  await announce(message);
                }}
                onCancel={() => setEditing(null)}
              />
            )}
          </div>

          <ProductTable products={products} isOwner={isOwner} onEdit={setEditing} onDelete={remove} />

          <section aria-labelledby="export-heading" className="card">
            <h2 id="export-heading">Export</h2>
            <p>Download a CSV file that opens in Excel, Numbers or Google Sheets.</p>
            <div className="button-row">
              <button type="button" className="button secondary" onClick={() => download(`products-${today}.csv`, productsCsv(products))}>
                Download products CSV
              </button>
              <button type="button" className="button secondary" onClick={() => download(`stock-movements-${today}.csv`, movementsCsv(movements))}>
                Download movements CSV
              </button>
            </div>
          </section>

          <MovementHistory movements={movements} />
        </>
      )}
    </>
  );
}

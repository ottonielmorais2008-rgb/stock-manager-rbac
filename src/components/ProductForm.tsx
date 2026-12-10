import { useEffect, useRef, useState, type FormEvent } from "react";
import type { StockApi } from "../lib/api";
import { validateProduct, type FieldErrors } from "../lib/stock";
import type { Product, ProductInput } from "../lib/types";
import { Field, focusFirstError } from "./Field";

interface Props {
  api: StockApi;
  product: Product | null;
  onSaved: (message: string) => Promise<void>;
  onCancel: () => void;
}

export function ProductForm({ api, product, onSaved, onCancel }: Props) {
  const [values, setValues] = useState({
    sku: product?.sku ?? "",
    name: product?.name ?? "",
    category: product?.category ?? "",
    unit: product?.unit ?? "",
    lowStockThreshold: product ? String(product.lowStockThreshold) : "",
  });
  const [errors, setErrors] = useState<FieldErrors<ProductInput>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (product) headingRef.current?.focus();
  }, [product]);

  const set = (key: keyof typeof values) => (e: { target: { value: string } }) => setValues((v) => ({ ...v, [key]: e.target.value }));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const input: ProductInput = {
      sku: values.sku.trim().toUpperCase(),
      name: values.name,
      category: values.category,
      unit: values.unit,
      lowStockThreshold: values.lowStockThreshold.trim() === "" ? NaN : Number(values.lowStockThreshold),
    };
    const found = validateProduct(input);
    setErrors(found);
    setFormError(null);
    if (Object.keys(found).length) {
      requestAnimationFrame(() => focusFirstError(formRef.current));
      return;
    }
    setBusy(true);
    try {
      if (product) await api.updateProduct(product.id, input);
      else await api.createProduct(input);
      await onSaved(product ? `Saved changes to ${input.name.trim()}.` : `Added ${input.name.trim()}.`);
    } catch (e) {
      setFormError(e instanceof Error ? e.message : "Could not save the product.");
      setBusy(false);
    }
  };

  const title = product ? `Edit ${product.name}` : "Add a product";

  return (
    <section aria-labelledby="product-heading" className="card">
      <h2 id="product-heading" ref={headingRef} tabIndex={-1}>
        {title}
      </h2>
      <p className="hint">Owner only. New products start at 0; record a delivery to add stock.</p>
      {formError && (
        <div className="notice error" role="alert">
          {formError}
        </div>
      )}
      <form ref={formRef} onSubmit={submit} noValidate aria-labelledby="product-heading">
        <Field id="product-sku" label="SKU" hint="Capital letters, numbers and hyphens, like FLR-STR" error={errors.sku}>
          {(d, i) => <input id="product-sku" type="text" value={values.sku} onChange={set("sku")} aria-describedby={d} aria-invalid={i} autoCapitalize="characters" />}
        </Field>
        <Field id="product-name" label="Name" error={errors.name}>
          {(d, i) => <input id="product-name" type="text" value={values.name} onChange={set("name")} aria-describedby={d} aria-invalid={i} />}
        </Field>
        <Field id="product-category" label="Category" error={errors.category}>
          {(d, i) => <input id="product-category" type="text" value={values.category} onChange={set("category")} aria-describedby={d} aria-invalid={i} />}
        </Field>
        <Field id="product-unit" label="Unit" hint="For example kg, litre or each" error={errors.unit}>
          {(d, i) => <input id="product-unit" type="text" value={values.unit} onChange={set("unit")} aria-describedby={d} aria-invalid={i} />}
        </Field>
        <Field id="product-threshold" label="Low-stock threshold" hint="Alert when stock is at or below this number" error={errors.lowStockThreshold}>
          {(d, i) => (
            <input id="product-threshold" type="text" inputMode="numeric" value={values.lowStockThreshold} onChange={set("lowStockThreshold")} aria-describedby={d} aria-invalid={i} />
          )}
        </Field>
        <div className="button-row">
          <button type="submit" className="button" disabled={busy}>
            {busy ? "Saving…" : product ? "Save changes" : "Add product"}
          </button>
          {product && (
            <button type="button" className="button secondary" onClick={onCancel}>
              Cancel
            </button>
          )}
        </div>
      </form>
    </section>
  );
}

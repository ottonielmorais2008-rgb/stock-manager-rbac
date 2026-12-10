import { useRef, useState, type FormEvent } from "react";
import type { StockApi } from "../lib/api";
import { validateMovement, type FieldErrors } from "../lib/stock";
import { MOVEMENT_REASONS, type MovementInput, type MovementReason, type Product } from "../lib/types";
import { Field, focusFirstError } from "./Field";

interface Props {
  api: StockApi;
  products: Product[];
  onRecorded: (message: string) => Promise<void>;
}

export function MovementForm({ api, products, onRecorded }: Props) {
  const [productId, setProductId] = useState("");
  const [direction, setDirection] = useState<"in" | "out">("out");
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState<MovementReason>("sale");
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<FieldErrors<MovementInput>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const product = products.find((p) => String(p.id) === productId);
    const size = Number(amount);
    const input: MovementInput = { productId: Number(productId), change: direction === "in" ? size : -size, reason, note };
    const found = validateMovement(input, product);
    if (amount.trim() === "" || size <= 0) found.change = "Enter a whole number from 1 to 10,000";
    setErrors(found);
    setFormError(null);
    if (Object.keys(found).length) {
      requestAnimationFrame(() => focusFirstError(formRef.current));
      return;
    }
    setBusy(true);
    try {
      await api.recordMovement(input);
      setAmount("");
      setNote("");
      await onRecorded(`Recorded ${direction === "in" ? "+" : "−"}${size} ${product!.unit} of ${product!.name}.`);
    } catch (e) {
      setFormError(e instanceof Error ? e.message : "Could not record the movement.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-labelledby="movement-heading" className="card">
      <h2 id="movement-heading">Record a stock movement</h2>
      {formError && (
        <div className="notice error" role="alert">
          {formError}
        </div>
      )}
      <form ref={formRef} onSubmit={submit} noValidate aria-labelledby="movement-heading">
        <Field id="movement-product" label="Product" error={errors.productId}>
          {(describedBy, invalid) => (
            <select id="movement-product" value={productId} onChange={(e) => setProductId(e.target.value)} aria-describedby={describedBy} aria-invalid={invalid}>
              <option value="">Choose a product</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.quantity} {p.unit})
                </option>
              ))}
            </select>
          )}
        </Field>

        <fieldset className="field">
          <legend>Direction</legend>
          <div className="radios">
            <label>
              <input type="radio" name="direction" value="in" checked={direction === "in"} onChange={() => { setDirection("in"); setReason("delivery"); }} />
              Stock in
            </label>
            <label>
              <input type="radio" name="direction" value="out" checked={direction === "out"} onChange={() => { setDirection("out"); setReason("sale"); }} />
              Stock out
            </label>
          </div>
        </fieldset>

        <Field id="movement-amount" label="Quantity" hint="Whole units, for example 5" error={errors.change}>
          {(describedBy, invalid) => (
            <input id="movement-amount" type="text" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} aria-describedby={describedBy} aria-invalid={invalid} />
          )}
        </Field>

        <Field id="movement-reason" label="Reason">
          {() => (
            <select id="movement-reason" value={reason} onChange={(e) => setReason(e.target.value as MovementReason)}>
              {MOVEMENT_REASONS.map((r) => (
                <option key={r} value={r}>
                  {r[0].toUpperCase() + r.slice(1)}
                </option>
              ))}
            </select>
          )}
        </Field>

        <Field id="movement-note" label="Note (optional)" error={errors.note}>
          {(describedBy, invalid) => (
            <input id="movement-note" type="text" maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} aria-describedby={describedBy} aria-invalid={invalid} />
          )}
        </Field>

        <button type="submit" className="button" disabled={busy}>
          {busy ? "Recording…" : "Record movement"}
        </button>
      </form>
    </section>
  );
}

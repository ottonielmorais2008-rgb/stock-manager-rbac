import { useEffect, useRef, useState, type FormEvent } from "react";

export const DEMO_ACCOUNTS = {
  owner: { email: "owner.demo@example.com", password: "BakeryOwner-Demo-2026" },
  staff: { email: "staff.demo@example.com", password: "BakeryStaff-Demo-2026" },
} as const;

export function LoginForm({ onSignIn }: { onSignIn: (email: string, password: string) => Promise<void> }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const errorRef = useRef<HTMLDivElement>(null);

  useEffect(() => headingRef.current?.focus(), []);
  useEffect(() => {
    if (error) errorRef.current?.focus();
  }, [error]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!email.trim() || !password) {
      setError("Enter your email and password");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await onSignIn(email.trim(), password);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Sign-in failed");
      setBusy(false);
    }
  };

  const fillDemo = (role: keyof typeof DEMO_ACCOUNTS) => {
    setEmail(DEMO_ACCOUNTS[role].email);
    setPassword(DEMO_ACCOUNTS[role].password);
    setError(null);
  };

  return (
    <div className="login">
      <h1 ref={headingRef} tabIndex={-1}>
        Sign in to the bakery stock room
      </h1>
      <p className="lead">
        Owners manage products and low-stock thresholds. Staff record deliveries, sales and waste. The database enforces both roles.
      </p>

      {error && (
        <div className="notice error" role="alert" tabIndex={-1} ref={errorRef}>
          {error}
        </div>
      )}

      <form onSubmit={submit} noValidate className="card" aria-label="Sign in">
        <div className="field">
          <label htmlFor="email">Email</label>
          <input id="email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="password">Password</label>
          <input id="password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        <button type="submit" className="button" disabled={busy}>
          {busy ? "Signing in…" : "Sign in"}
        </button>
      </form>

      <section aria-labelledby="demo-heading" className="card demo">
        <h2 id="demo-heading">Try a demo account</h2>
        <p>These buttons fill in the form with public demo details. Then press Sign in.</p>
        <div className="button-row">
          <button type="button" className="button secondary" onClick={() => fillDemo("owner")}>
            Use owner demo
          </button>
          <button type="button" className="button secondary" onClick={() => fillDemo("staff")}>
            Use staff demo
          </button>
        </div>
      </section>
    </div>
  );
}

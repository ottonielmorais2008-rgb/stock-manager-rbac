import { useCallback, useEffect, useState } from "react";
import { Dashboard } from "./components/Dashboard";
import { LoginForm } from "./components/LoginForm";
import type { StockApi } from "./lib/api";
import type { downloadCsv } from "./lib/csv";
import type { Profile, SessionUser } from "./lib/types";

type AuthState =
  | { status: "loading" }
  | { status: "signed-out" }
  | { status: "no-role"; user: SessionUser }
  | { status: "signed-in"; user: SessionUser; profile: Profile };

export function App({ api, download }: { api: StockApi | null; download?: typeof downloadCsv }) {
  const [auth, setAuth] = useState<AuthState>(api ? { status: "loading" } : { status: "signed-out" });

  const resolve = useCallback(
    async (user: SessionUser | null) => {
      if (!api || !user) return setAuth({ status: "signed-out" });
      const profile = await api.getProfile(user.id).catch(() => null);
      setAuth(profile ? { status: "signed-in", user, profile } : { status: "no-role", user });
    },
    [api],
  );

  useEffect(() => {
    if (!api) return;
    let active = true;
    api
      .getSessionUser()
      .then((user) => (active ? resolve(user) : undefined))
      .catch(() => active && setAuth({ status: "signed-out" }));
    return () => {
      active = false;
    };
  }, [api, resolve]);

  const signOut = async () => {
    await api?.signOut();
    setAuth({ status: "signed-out" });
  };

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to main content
      </a>
      <header className="site-header">
        <div className="container header-inner">
          <p className="brand">
            <span aria-hidden="true">📦</span> Stock Manager
          </p>
          {auth.status === "signed-in" && (
            <div className="header-user">
              <span>
                {auth.profile.displayName}{" "}
                <span className={`role-badge role-${auth.profile.role}`}>{auth.profile.role === "owner" ? "Owner" : "Staff"}</span>
              </span>
              <button type="button" className="button secondary" onClick={signOut}>
                Sign out
              </button>
            </div>
          )}
        </div>
      </header>
      <main id="main" className="container" tabIndex={-1}>
        {!api ? (
          <div className="notice error" role="alert">
            <h1>Configuration missing</h1>
            <p>Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY, then rebuild.</p>
          </div>
        ) : auth.status === "loading" ? (
          <p role="status">Loading…</p>
        ) : auth.status === "signed-out" ? (
          <LoginForm onSignIn={async (email, password) => resolve(await api.signIn(email, password))} />
        ) : auth.status === "no-role" ? (
          <div className="notice">
            <h1>No access yet</h1>
            <p>Your account ({auth.user.email}) has not been given a role. Ask the owner to add you.</p>
            <button type="button" className="button secondary" onClick={signOut}>
              Sign out
            </button>
          </div>
        ) : (
          <Dashboard api={api} profile={auth.profile} download={download} />
        )}
      </main>
      <footer className="site-footer">
        <div className="container">
          <p>
            Demo data resets every night at 03:00 UTC.{" "}
            <a href="https://github.com/ottonielmorais2008-rgb/stock-manager-rbac">Source code on GitHub</a>
          </p>
        </div>
      </footer>
    </>
  );
}

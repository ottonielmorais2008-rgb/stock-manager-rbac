# Stock Manager (owner and staff roles)

A stock manager for a small bakery. The **owner** manages products and low-stock thresholds. **Staff** record stock coming in and going out. The roles are enforced in the database with Postgres **Row Level Security**, not only hidden in the UI.

**Live demo:** https://stock-manager-rbac.vercel.app

## Try it

The demo accounts are public on purpose. They only unlock sample bakery data, which resets every night at 03:00 UTC.

| Role  | Email                    | Password                |
| ----- | ------------------------ | ----------------------- |
| Owner | `owner.demo@example.com` | `BakeryOwner-Demo-2026` |
| Staff | `staff.demo@example.com` | `BakeryStaff-Demo-2026` |

The sign-in page has **Use owner demo** and **Use staff demo** buttons that fill these in for you.

## Features

- Email and password sign-in with Supabase Auth.
- Product list with quantities, low-stock thresholds and a status for each item.
- **In-app low-stock alerts**, listing the items furthest below their threshold first.
- Record stock movements (in or out) with a reason (delivery, sale, waste, correction, return) and an optional note.
- **Audit trail:** every movement stores who made it, when, and the stock level after it. Nobody can edit or delete it.
- Owner only: add, edit and delete products and change thresholds.
- **CSV export** of products and movements, with protection against spreadsheet formula injection.
- Built to WCAG 2.1 AA: labelled forms, inline errors linked to their fields, focus moved to the first error, a status region for screen readers, a skip link, visible focus, and keyboard-scrollable tables.

## Roles and RLS design

```
browser (publishable key + user JWT)
        │
        ▼
 Supabase Data API ──► Postgres RLS policies ──► private.is_owner() / private.has_app_role()
                                                   (security definer, schema not exposed)
```

| Action                                  | Anonymous | Staff | Owner |
| --------------------------------------- | :-------: | :---: | :---: |
| Read products, movements and names       |    ✗      |  ✓    |  ✓    |
| Record a movement (in their own name)    |    ✗      |  ✓    |  ✓    |
| Create, edit or delete products          |    ✗      |  ✗    |  ✓    |
| Change low-stock thresholds              |    ✗      |  ✗    |  ✓    |
| Set a quantity directly                  |    ✗      |  ✗    |  ✗    |
| Edit or delete movement history          |    ✗      |  ✗    |  ✗    |
| Change anyone's role                     |    ✗      |  ✗    |  ✗    |

How it is enforced:

- **Roles** live in `public.profiles`. The client can read profiles but has no insert, update or delete privilege, so nobody can promote themselves. A user who signs up without a profile sees nothing.
- **Helper functions** `private.is_owner()` and `private.has_app_role()` are `security definer` with an empty `search_path`, in a schema the Data API does not expose. Policies call them as `(select private.is_owner())`, so Postgres evaluates them once per query.
- **Column privileges:** `authenticated` can only insert or update `sku, name, category, unit, low_stock_threshold` on products, and only `product_id, change, reason, note` on movements. `quantity`, `created_by` and timestamps cannot be written by the client.
- **Stock changes** go through a `before insert` trigger on `stock_movements`. It locks the product row, rejects stock going below zero, updates the quantity, and snapshots the product name for the audit trail.
- **Anonymous** users have no table privileges at all.
- The demo resets with `private.reset_demo_data()`, scheduled with `pg_cron`. It is not callable from the API.

The schema, policies, trigger and reset are in [`supabase/migrations`](supabase/migrations). [`supabase/seed/demo_users.sql`](supabase/seed/demo_users.sql) creates the demo accounts.

## Tech

React 19, TypeScript, Vite, Supabase (Auth, Postgres, RLS, pg_cron), Vitest, Testing Library, axe-core, GitHub Actions and Vercel.

## Run it locally

```bash
npm install
cp .env.example .env.local   # add your Supabase URL and publishable (anon) key
npm run dev
```

To use your own Supabase project, apply the files in `supabase/migrations` in order, then run `supabase/seed/demo_users.sql` as the `postgres` role. Only the public URL and publishable key go to the frontend. The service-role key is never used by the app.

## Tests

| Command            | What it runs                                                                                                   | Result      |
| ------------------ | -------------------------------------------------------------------------------------------------------------- | ----------- |
| `npm test`         | 32 unit and UI tests: stock rules, CSV export, error mapping, both role dashboards, forms, validation, and axe-core (WCAG 2.1 A/AA) on the sign-in page and both dashboards | 32 passing  |
| `npm run test:rls` | 18 integration tests against the live Supabase project, using the publishable key and the demo accounts            | 18 passing  |

The RLS tests prove that:

- Anonymous users cannot read products, movements or profiles, and cannot write anything.
- Staff cannot change thresholds, rename, create or delete products, set quantities directly, edit or delete history, record movements as someone else, change their own role, or call the reset function.
- Staff can record movements, which update stock and are attributed to them. Stock cannot go below zero.
- The owner can change thresholds and create or delete products, but still cannot set a quantity directly.

CI runs lint, typecheck, unit tests and the build, plus the RLS tests against the demo project. The RLS tests add two `correction` movements (+1 and −1) per run, which the nightly reset clears.

**Accessibility:** jsdom cannot compute colours, so colour contrast is excluded from the Vitest axe checks. The live site was also checked in headless Chrome with axe-core (WCAG 2.1 A/AA and best practices, colour contrast included) on the sign-in page and on the owner and staff dashboards after signing in with the demo accounts: 0 violations on each page.

**Not yet tested:**

- Manual screen-reader testing (NVDA, VoiceOver).
- Concurrent edits by several users at the same time.
- Sign-up and password reset flows (the demo uses pre-created accounts).

## Licence

MIT

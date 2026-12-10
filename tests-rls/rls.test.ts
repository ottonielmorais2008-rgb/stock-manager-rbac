import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { DEMO_ACCOUNTS } from "../src/components/LoginForm";

const url = process.env.VITE_SUPABASE_URL;
const key = process.env.VITE_SUPABASE_ANON_KEY;
if (!url || !key) throw new Error("Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY (public values) to run the RLS tests.");

const client = () => createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

async function signIn(role: keyof typeof DEMO_ACCOUNTS): Promise<{ db: SupabaseClient; userId: string }> {
  const db = client();
  const { data, error } = await db.auth.signInWithPassword(DEMO_ACCOUNTS[role]);
  if (error || !data.user) throw new Error(`Demo ${role} sign-in failed: ${error?.message}`);
  return { db, userId: data.user.id };
}

const anon = client();
let owner: Awaited<ReturnType<typeof signIn>>;
let staff: Awaited<ReturnType<typeof signIn>>;
let flour: { id: number; quantity: number; low_stock_threshold: number; name: string };

async function readFlour(db: SupabaseClient) {
  const { data, error } = await db.from("products").select("id, quantity, low_stock_threshold, name").eq("sku", "FLR-STR").single();
  if (error) throw error;
  return data;
}

beforeAll(async () => {
  owner = await signIn("owner");
  staff = await signIn("staff");
  flour = await readFlour(owner.db);
});

afterAll(async () => {
  await owner.db.auth.signOut();
  await staff.db.auth.signOut();
});

describe("unauthenticated visitors", () => {
  it.each(["products", "stock_movements", "profiles"])("cannot read %s", async (table) => {
    const { data, error } = await anon.from(table).select("*");
    expect(data ?? []).toHaveLength(0);
    expect(error?.code).toBe("42501");
  });

  it("cannot create products or record movements", async () => {
    const product = await anon.from("products").insert({ sku: "ANON-1", name: "Hack", category: "x", unit: "x", low_stock_threshold: 0 });
    expect(product.error?.code).toBe("42501");
    const movement = await anon.from("stock_movements").insert({ product_id: flour.id, change: 1, reason: "correction" });
    expect(movement.error?.code).toBe("42501");
  });
});

describe("staff", () => {
  it("can read products, movements and names for the audit trail", async () => {
    const products = await staff.db.from("products").select("id");
    expect(products.error).toBeNull();
    expect(products.data!.length).toBeGreaterThan(0);
    const movements = await staff.db.from("stock_movements").select("id, author:profiles(display_name)").limit(5);
    expect(movements.error).toBeNull();
    expect(movements.data!.length).toBeGreaterThan(0);
  });

  it("cannot change a low-stock threshold (RLS filters the update to zero rows)", async () => {
    const { data, error } = await staff.db.from("products").update({ low_stock_threshold: 0 }).eq("id", flour.id).select("id");
    expect(error).toBeNull();
    expect(data).toEqual([]);
    expect((await readFlour(owner.db)).low_stock_threshold).toBe(flour.low_stock_threshold);
  });

  it("cannot rename or otherwise edit a product", async () => {
    const { data } = await staff.db.from("products").update({ name: "Renamed by staff" }).eq("id", flour.id).select("id");
    expect(data).toEqual([]);
    expect((await readFlour(owner.db)).name).toBe(flour.name);
  });

  it("cannot set a quantity directly (column privilege)", async () => {
    const { error } = await staff.db.from("products").update({ quantity: 9999 }).eq("id", flour.id);
    expect(error?.code).toBe("42501");
  });

  it("cannot create or delete products", async () => {
    const created = await staff.db.from("products").insert({ sku: "STAFF-1", name: "Staff product", category: "x", unit: "x", low_stock_threshold: 1 });
    expect(created.error?.code).toBe("42501");
    const deleted = await staff.db.from("products").delete().eq("id", flour.id).select("id");
    expect(deleted.data ?? []).toEqual([]);
    expect((await readFlour(owner.db)).id).toBe(flour.id);
  });

  it("cannot edit or delete the movement history", async () => {
    const updated = await staff.db.from("stock_movements").update({ note: "tampered" }).gt("id", 0);
    expect(updated.error?.code).toBe("42501");
    const deleted = await staff.db.from("stock_movements").delete().gt("id", 0);
    expect(deleted.error?.code).toBe("42501");
  });

  it("cannot record a movement in someone else's name", async () => {
    const { error } = await staff.db.from("stock_movements").insert({ product_id: flour.id, change: 1, reason: "correction", created_by: owner.userId });
    expect(error?.code).toBe("42501");
  });

  it("cannot change their own role", async () => {
    const { error } = await staff.db.from("profiles").update({ role: "owner" }).eq("id", staff.userId);
    expect(error?.code).toBe("42501");
  });

  it("cannot call the private helper or reset functions through the API", async () => {
    const { error } = await staff.db.rpc("reset_demo_data");
    expect(error).not.toBeNull();
  });

  it("can record movements, which update stock and are attributed to them", async () => {
    const before = (await readFlour(staff.db)).quantity;
    const added = await staff.db
      .from("stock_movements")
      .insert({ product_id: flour.id, change: 1, reason: "correction", note: "Automated RLS test (+1)" })
      .select("change, quantity_after, created_by")
      .single();
    expect(added.error).toBeNull();
    expect(added.data).toEqual({ change: 1, quantity_after: before + 1, created_by: staff.userId });

    const removed = await staff.db
      .from("stock_movements")
      .insert({ product_id: flour.id, change: -1, reason: "correction", note: "Automated RLS test (-1)" })
      .select("quantity_after")
      .single();
    expect(removed.data?.quantity_after).toBe(before);
  });

  it("cannot take out more stock than exists", async () => {
    const { quantity } = await readFlour(staff.db);
    const { error } = await staff.db.from("stock_movements").insert({ product_id: flour.id, change: -(quantity + 1), reason: "sale" });
    expect(error?.code).toBe("23514");
  });
});

describe("owner", () => {
  it("can change a low-stock threshold", async () => {
    const { data, error } = await owner.db.from("products").update({ low_stock_threshold: flour.low_stock_threshold + 1 }).eq("id", flour.id).select("low_stock_threshold");
    expect(error).toBeNull();
    expect(data).toEqual([{ low_stock_threshold: flour.low_stock_threshold + 1 }]);
    await owner.db.from("products").update({ low_stock_threshold: flour.low_stock_threshold }).eq("id", flour.id);
    expect((await readFlour(owner.db)).low_stock_threshold).toBe(flour.low_stock_threshold);
  });

  it("can create and delete a product", async () => {
    const sku = `TEST-${Date.now().toString(36).toUpperCase()}`.slice(0, 20);
    const created = await owner.db.from("products").insert({ sku, name: "RLS test product", category: "Test", unit: "each", low_stock_threshold: 1 }).select("id, quantity").single();
    expect(created.error).toBeNull();
    expect(created.data?.quantity).toBe(0);
    const deleted = await owner.db.from("products").delete().eq("id", created.data!.id).select("id");
    expect(deleted.data).toEqual([{ id: created.data!.id }]);
  });

  it("still cannot set a quantity directly, so every change is audited", async () => {
    const { error } = await owner.db.from("products").update({ quantity: 1 }).eq("id", flour.id);
    expect(error?.code).toBe("42501");
  });
});

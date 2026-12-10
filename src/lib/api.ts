import type { SupabaseClient } from "@supabase/supabase-js";
import type { Movement, MovementInput, MovementReason, Product, ProductInput, Profile, Role, SessionUser } from "./types";

export interface StockApi {
  getSessionUser(): Promise<SessionUser | null>;
  signIn(email: string, password: string): Promise<SessionUser>;
  signOut(): Promise<void>;
  getProfile(userId: string): Promise<Profile | null>;
  listProducts(): Promise<Product[]>;
  listMovements(limit?: number): Promise<Movement[]>;
  createProduct(input: ProductInput): Promise<void>;
  updateProduct(id: number, input: ProductInput): Promise<void>;
  deleteProduct(id: number): Promise<void>;
  recordMovement(input: MovementInput): Promise<void>;
}

export class ApiError extends Error {}

export const NO_PERMISSION = "You don't have permission to do that.";

interface PgError {
  code?: string;
  message: string;
}

export function friendlyError(error: PgError): ApiError {
  switch (error.code) {
    case "42501":
      return new ApiError(NO_PERMISSION);
    case "23505":
      return new ApiError("A product with that SKU already exists.");
    case "23514":
      return new ApiError(error.message.startsWith("Not enough stock") ? error.message : "That value isn't allowed.");
    case "P0002":
    case "23503":
      return new ApiError("That product no longer exists. Refresh and try again.");
    default:
      return new ApiError(error.message || "Something went wrong. Try again.");
  }
}

function check<T>(result: { data: T; error: PgError | null }): T {
  if (result.error) throw friendlyError(result.error);
  return result.data;
}

interface ProductRow {
  id: number;
  sku: string;
  name: string;
  category: string;
  unit: string;
  quantity: number;
  low_stock_threshold: number;
  updated_at: string;
}

interface MovementRow {
  id: number;
  product_id: number | null;
  product_sku: string;
  product_name: string;
  change: number;
  quantity_after: number;
  reason: MovementReason;
  note: string | null;
  created_by: string;
  created_at: string;
  author: { display_name: string } | null;
}

export const toProductRow = (input: ProductInput) => ({
  sku: input.sku,
  name: input.name.trim(),
  category: input.category.trim(),
  unit: input.unit.trim(),
  low_stock_threshold: input.lowStockThreshold,
});

export function createSupabaseApi(client: SupabaseClient): StockApi {
  return {
    async getSessionUser() {
      const { data } = await client.auth.getSession();
      const user = data.session?.user;
      return user ? { id: user.id, email: user.email ?? "" } : null;
    },
    async signIn(email, password) {
      const { data, error } = await client.auth.signInWithPassword({ email, password });
      if (error || !data.user) throw new ApiError("Email or password is incorrect.");
      return { id: data.user.id, email: data.user.email ?? email };
    },
    async signOut() {
      await client.auth.signOut();
    },
    async getProfile(userId) {
      const row = check(
        await client.from("profiles").select("id, display_name, role").eq("id", userId).maybeSingle<{ id: string; display_name: string; role: Role }>(),
      );
      return row ? { id: row.id, displayName: row.display_name, role: row.role } : null;
    },
    async listProducts() {
      const rows = check(
        await client.from("products").select("id, sku, name, category, unit, quantity, low_stock_threshold, updated_at").order("name").returns<ProductRow[]>(),
      );
      return (rows ?? []).map((r) => ({
        id: r.id,
        sku: r.sku,
        name: r.name,
        category: r.category,
        unit: r.unit,
        quantity: r.quantity,
        lowStockThreshold: r.low_stock_threshold,
        updatedAt: r.updated_at,
      }));
    },
    async listMovements(limit = 200) {
      const rows = check(
        await client
          .from("stock_movements")
          .select("id, product_id, product_sku, product_name, change, quantity_after, reason, note, created_by, created_at, author:profiles(display_name)")
          .order("created_at", { ascending: false })
          .order("id", { ascending: false })
          .limit(limit)
          .returns<MovementRow[]>(),
      );
      return (rows ?? []).map((r) => ({
        id: r.id,
        productId: r.product_id,
        productSku: r.product_sku,
        productName: r.product_name,
        change: r.change,
        quantityAfter: r.quantity_after,
        reason: r.reason,
        note: r.note,
        createdBy: r.created_by,
        createdByName: r.author?.display_name ?? "Unknown",
        createdAt: r.created_at,
      }));
    },
    async createProduct(input) {
      check(await client.from("products").insert(toProductRow(input)));
    },
    async updateProduct(id, input) {
      const rows = check(await client.from("products").update(toProductRow(input)).eq("id", id).select("id"));
      if (!rows?.length) throw new ApiError(NO_PERMISSION);
    },
    async deleteProduct(id) {
      const rows = check(await client.from("products").delete().eq("id", id).select("id"));
      if (!rows?.length) throw new ApiError(NO_PERMISSION);
    },
    async recordMovement(input) {
      check(
        await client.from("stock_movements").insert({
          product_id: input.productId,
          change: input.change,
          reason: input.reason,
          note: input.note.trim() || null,
        }),
      );
    },
  };
}

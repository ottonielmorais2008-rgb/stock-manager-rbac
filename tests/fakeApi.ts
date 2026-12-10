import { ApiError, NO_PERMISSION, type StockApi } from "../src/lib/api";
import type { Movement, Product, Profile, SessionUser } from "../src/lib/types";
import { product } from "./fixtures";

const USERS: Record<string, { password: string; profile: Profile | null }> = {
  "owner.demo@example.com": { password: "BakeryOwner-Demo-2026", profile: { id: "owner-id", displayName: "Olivia (owner)", role: "owner" } },
  "staff.demo@example.com": { password: "BakeryStaff-Demo-2026", profile: { id: "staff-id", displayName: "Sam (staff)", role: "staff" } },
  "new@example.com": { password: "pw", profile: null },
};

/** In-memory StockApi that mirrors the database rules (owner-only product writes, no negative stock). */
export function createFakeApi(signedInAs?: keyof typeof USERS) {
  let session: SessionUser | null = signedInAs ? { id: USERS[signedInAs].profile?.id ?? "new-id", email: signedInAs } : null;
  let products: Product[] = [
    product({ id: 1, sku: "FLR-STR", name: "Strong white bread flour", quantity: 18, lowStockThreshold: 25 }),
    product({ id: 2, sku: "SUG-CST", name: "Caster sugar", quantity: 15, lowStockThreshold: 8 }),
    product({ id: 3, sku: "EGG-FR", name: "Free-range eggs", category: "Chilled", unit: "tray", quantity: 3, lowStockThreshold: 4 }),
  ];
  const movements: Movement[] = [];
  let nextId = 10;

  const profileOf = () => Object.values(USERS).find((u) => u.profile?.id === session?.id)?.profile ?? null;
  const requireOwner = () => {
    if (profileOf()?.role !== "owner") throw new ApiError(NO_PERMISSION);
  };

  const api: StockApi = {
    getSessionUser: async () => session,
    signIn: async (email, password) => {
      const user = USERS[email];
      if (!user || user.password !== password) throw new ApiError("Email or password is incorrect.");
      session = { id: user.profile?.id ?? "new-id", email };
      return session;
    },
    signOut: async () => {
      session = null;
    },
    getProfile: async (id) => Object.values(USERS).find((u) => u.profile?.id === id)?.profile ?? null,
    listProducts: async () => [...products].sort((a, b) => a.name.localeCompare(b.name)),
    listMovements: async () => [...movements].reverse(),
    createProduct: async (input) => {
      requireOwner();
      if (products.some((p) => p.sku === input.sku)) throw new ApiError("A product with that SKU already exists.");
      products.push({ id: nextId++, quantity: 0, updatedAt: new Date().toISOString(), ...input });
    },
    updateProduct: async (id, input) => {
      requireOwner();
      products = products.map((p) => (p.id === id ? { ...p, ...input } : p));
    },
    deleteProduct: async (id) => {
      requireOwner();
      products = products.filter((p) => p.id !== id);
    },
    recordMovement: async (input) => {
      const profile = profileOf();
      if (!profile) throw new ApiError(NO_PERMISSION);
      const p = products.find((x) => x.id === input.productId)!;
      if (p.quantity + input.change < 0) throw new ApiError(`Not enough stock: ${p.name} has ${p.quantity} ${p.unit}`);
      p.quantity += input.change;
      movements.push({
        id: nextId++,
        productId: p.id,
        productSku: p.sku,
        productName: p.name,
        change: input.change,
        quantityAfter: p.quantity,
        reason: input.reason,
        note: input.note || null,
        createdBy: profile.id,
        createdByName: profile.displayName,
        createdAt: "2026-12-10T10:00:00.000Z",
      });
    },
  };
  return { api, getProducts: () => products, getMovements: () => movements };
}

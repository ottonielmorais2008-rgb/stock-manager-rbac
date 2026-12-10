export type Role = "owner" | "staff";

export const MOVEMENT_REASONS = ["delivery", "sale", "waste", "correction", "return"] as const;
export type MovementReason = (typeof MOVEMENT_REASONS)[number];

export interface SessionUser {
  id: string;
  email: string;
}

export interface Profile {
  id: string;
  displayName: string;
  role: Role;
}

export interface Product {
  id: number;
  sku: string;
  name: string;
  category: string;
  unit: string;
  quantity: number;
  lowStockThreshold: number;
  updatedAt: string;
}

export interface ProductInput {
  sku: string;
  name: string;
  category: string;
  unit: string;
  lowStockThreshold: number;
}

export interface Movement {
  id: number;
  productId: number | null;
  productSku: string;
  productName: string;
  change: number;
  quantityAfter: number;
  reason: MovementReason;
  note: string | null;
  createdBy: string;
  createdByName: string;
  createdAt: string;
}

export interface MovementInput {
  productId: number;
  change: number;
  reason: MovementReason;
  note: string;
}

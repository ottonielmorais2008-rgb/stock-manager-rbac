import { createClient } from "@supabase/supabase-js";
import { createSupabaseApi, type StockApi } from "./api";

export function createApiFromEnv(): StockApi | null {
  const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
  if (!url || !key) return null;
  return createSupabaseApi(createClient(url, key));
}

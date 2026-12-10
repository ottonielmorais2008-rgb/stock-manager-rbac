import { loadEnv } from "vite";
import { defineConfig } from "vitest/config";

// Integration tests that hit the live Supabase project with the public key and the demo accounts.
export default defineConfig(({ mode }) => ({
  test: {
    environment: "node",
    include: ["tests-rls/**/*.test.ts"],
    testTimeout: 20000,
    fileParallelism: false,
    env: loadEnv(mode, process.cwd(), "VITE_"),
  },
}));

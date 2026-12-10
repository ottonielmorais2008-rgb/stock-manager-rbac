import { defineConfig } from "vitest/config";

// Integration tests that hit the live Supabase project with the public key and demo accounts.
export default defineConfig({
  test: {
    environment: "node",
    include: ["tests-rls/**/*.test.ts"],
    testTimeout: 20000,
    fileParallelism: false,
  },
});

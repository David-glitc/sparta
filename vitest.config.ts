import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Unit and route tests run in Node with no network and no D1; anything external is stubbed.
export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
    restoreMocks: true,
    unstubGlobals: true,
  },
});

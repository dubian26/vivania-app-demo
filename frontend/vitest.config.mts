import { fileURLToPath } from "node:url"
import { defineConfig } from "vitest/config"

// Frontend tests (F1-17): pure helpers in test/lib, components with
// Testing Library over jsdom in test/components and the demo-mode API
// emulator in test/mock-server (node environment, set per file).
export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL(".", import.meta.url)),
    },
  },
  test: {
    environment: "jsdom",
    include: ["test/**/*.test.{ts,tsx,mjs}"],
    setupFiles: ["test/setup.ts"],
    env: {
      MOCK_LATENCY_MS: "0",
      TZ: "UTC",
    },
  },
})

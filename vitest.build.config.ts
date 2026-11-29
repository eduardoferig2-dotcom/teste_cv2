import path from "node:path";
import { defineConfig } from "vitest/config";

// Só o teste do build de verdade (npm run test:build).
export default defineConfig({
  resolve: { alias: { "@": path.resolve(__dirname, "src") } },
  test: { environment: "node", include: ["tests/build/**/*.test.ts"], testTimeout: 60_000 },
});

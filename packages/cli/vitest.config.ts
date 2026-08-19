import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const root = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  test: {
    environment: "node",
  },
  resolve: {
    alias: {
      "@mcp2cli/core": path.join(root, "../core/src/index.ts"),
      "@mcp2cli/core/node": path.join(root, "../core/src/node.ts"),
      "@mcp2cli/gen": path.join(root, "../gen/src/index.ts"),
    },
  },
});

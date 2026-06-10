import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["src/**/*.test.ts"],
    environment: "node",
    server: {
      deps: {
        // Workspace packages ship raw TypeScript (main points at src/) —
        // inline them so vitest transforms them instead of node trying to
        // require .ts files directly.
        inline: [/@lociiq\/core/],
      },
    },
  },
});

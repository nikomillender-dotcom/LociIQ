import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["src/**/*.test.ts"],
    environment: "node",
    server: {
      deps: {
        // @lociiq/core ships raw TypeScript — inline so vitest transforms it
        inline: [/@lociiq\/core/],
      },
    },
  },
});

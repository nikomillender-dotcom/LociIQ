import { resolve } from "path";
import { defineConfig, externalizeDepsPlugin } from "electron-vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  main: {
    // @lociiq/core ships raw TS (main points at src/) — it must be bundled,
    // not externalized, or Node will try to require .ts files at runtime.
    plugins: [externalizeDepsPlugin({ exclude: ["@lociiq/core"] })],
  },
  preload: {
    plugins: [externalizeDepsPlugin()],
  },
  renderer: {
    resolve: {
      alias: {
        "@renderer": resolve("src/renderer/src"),
      },
    },
    plugins: [react()],
  },
});

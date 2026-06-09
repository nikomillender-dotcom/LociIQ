import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "../../apps/web/src/**/*.{ts,tsx}",
    "../../apps/desktop/src/**/*.{ts,tsx}",
    "./src/**/*.{ts,tsx}",
  ],
  darkMode: "class",
  theme: {
    extend: {},
  },
  plugins: [],
};

export default config;

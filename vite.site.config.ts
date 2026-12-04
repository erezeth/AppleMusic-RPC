import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { resolve } from "node:path";

const rawBase = process.env.VITE_BASE_PATH?.trim();
const base = rawBase ? rawBase.replace(/\/+$/, "/") : "./";

export default defineConfig({
  root: resolve(__dirname, "site"),
  base,
  publicDir: resolve(__dirname, "site/public"),
  plugins: [react(), tailwindcss()],
  build: {
    outDir: resolve(__dirname, "dist-site"),
    emptyOutDir: true,
  },
  server: {
    port: 4321,
  },
  preview: {
    port: 4322,
  },
});

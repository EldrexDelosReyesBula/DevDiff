import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import { devdiffDocs } from "./build/plugin";

const docsRoot = fileURLToPath(new URL(".", import.meta.url));

export default defineConfig({
  base: "/",
  plugins: [devdiffDocs({ docsRoot })],
  build: {
    outDir: "dist",
    emptyOutDir: true,
    target: "es2022",
    cssMinify: true,
  },
  server: {
    port: 5173,
  },
  preview: {
    port: 4173,
  },
});

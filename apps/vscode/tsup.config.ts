import { defineConfig } from "tsup";

export default defineConfig((options) => ({
  entry: ["src/index.ts"],
  format: ["cjs"],
  dts: true,
  clean: !options.watch,
  sourcemap: true,
  minify: false,
  treeshake: true,
  external: ["vscode"],
  noExternal: [/^@eldrex\//],
}));

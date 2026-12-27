import fs from "node:fs";
import { builtinModules } from "node:module";
import path from "node:path";
import { loadEnvFile, repoRoot, run } from "./lib.mjs";

loadEnvFile();

const vscodeDir = path.join(repoRoot, "apps", "vscode");
const manifestPath = path.join(vscodeDir, "package.json");
const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));

run("pnpm", ["--filter", String(manifest.name), "build"], { cwd: repoRoot });

const entryPath = path.join(vscodeDir, manifest.main);
if (!fs.existsSync(entryPath)) {
  throw new Error(`Extension entry point was not built: ${entryPath}`);
}

const builtins = new Set([
  ...builtinModules,
  ...builtinModules.map((name) => `node:${name}`),
]);
const bundle = fs.readFileSync(entryPath, "utf8");
const unexpected = [
  ...new Set(
    [...bundle.matchAll(/require\("([^"]+)"\)/g)]
      .map((match) => match[1])
      .filter((name) => name !== "vscode" && !builtins.has(name)),
  ),
];
if (unexpected.length > 0) {
  throw new Error(
    `Extension bundle has external runtime dependencies: ${unexpected.join(", ")}`,
  );
}

const vsixName = `${manifest.name}-${manifest.version}.vsix`;
const outputPath = path.join(repoRoot, vsixName);
run(
  "vsce",
  [
    "package",
    "--no-dependencies",
    "--pre-release",
    "--out",
    outputPath,
  ],
  { cwd: vscodeDir },
);

console.log(`VSIX written to ${outputPath}`);

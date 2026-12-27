import fs from "node:fs";
import path from "node:path";
import { loadEnvFile, repoRoot, run } from "./lib.mjs";

loadEnvFile();

const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const vsixIndex = args.indexOf("--vsix");
const manifest = JSON.parse(
  fs.readFileSync(path.join(repoRoot, "apps", "vscode", "package.json"), "utf8"),
);
const defaultVsix = `${manifest.name}-${manifest.version}.vsix`;
const vsixPath =
  vsixIndex >= 0
    ? path.resolve(process.cwd(), args[vsixIndex + 1] ?? "")
    : path.join(repoRoot, defaultVsix);

if (!fs.existsSync(vsixPath)) {
  throw new Error(
    `VSIX not found: ${vsixPath}. Run "pnpm package:vsix" first.`,
  );
}

if (!process.env.OVSX_PAT && process.env.OPEN_VSX) {
  process.env.OVSX_PAT = process.env.OPEN_VSX;
}

if (!process.env.OVSX_PAT) {
  throw new Error(
    "Open VSX token is missing. Set OPEN_VSX or OVSX_PAT in the environment or local .env file.",
  );
}

if (dryRun) {
  console.log(`Would publish ${vsixPath} to Open VSX as ${manifest.publisher}.${manifest.name} ${manifest.version}.`);
  process.exit(0);
}

const publishArgs = ["publish", "--packagePath", vsixPath];
if (args.includes("--skip-duplicate")) {
  publishArgs.push("--skip-duplicate");
}

run("ovsx", publishArgs, { cwd: repoRoot });

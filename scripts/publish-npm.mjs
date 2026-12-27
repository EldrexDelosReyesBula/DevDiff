import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { loadEnvFile, repoRoot, run } from "./lib.mjs";

loadEnvFile();

const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const skipBuild = args.includes("--skip-build");
const tagIndex = args.indexOf("--tag");
const tag = tagIndex >= 0 ? args[tagIndex + 1] : "next";

if (!tag || !/^[a-z][a-z0-9._-]*$/i.test(tag)) {
  throw new Error(`Invalid npm dist-tag: ${tag ?? "(missing)"}`);
}

const publishablePackages = [
  "packages/core",
  "plugins/git",
  "plugins/analyzers",
  "plugins/outputs",
  "apps/cli",
  "apps/mcp",
  "apps/ci",
];

for (const directory of publishablePackages) {
  const manifestPath = path.join(repoRoot, directory, "package.json");
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  if (manifest.private) {
    throw new Error(`${manifest.name} is still marked private.`);
  }
  if (!manifest.publishConfig || manifest.publishConfig.access !== "public") {
    throw new Error(`${manifest.name} is missing public publishConfig.`);
  }
}

if (!skipBuild) {
  run("pnpm", ["build"], { cwd: repoRoot });
}

const env = { ...process.env };
let temporaryConfig;

if (env.NPM_TOKEN) {
  const configDir = fs.mkdtempSync(path.join(os.tmpdir(), "devdiff-npm-"));
  const configPath = path.join(configDir, ".npmrc");
  fs.writeFileSync(
    configPath,
    `//registry.npmjs.org/:_authToken=${env.NPM_TOKEN}\nregistry=https://registry.npmjs.org/\n`,
    { mode: 0o600 },
  );
  temporaryConfig = { configDir, configPath };
  env.npm_config_userconfig = configPath;
}

try {
  for (const directory of publishablePackages) {
    const manifest = JSON.parse(
      fs.readFileSync(
        path.join(repoRoot, directory, "package.json"),
        "utf8",
      ),
    );
    const publishArgs = [
      "publish",
      "--tag",
      tag,
      "--access",
      "public",
      "--no-git-checks",
    ];
    if (dryRun) {
      publishArgs.push("--dry-run");
    }
    run("pnpm", publishArgs, {
      cwd: path.join(repoRoot, directory),
      env,
    });
    console.log(
      `${dryRun ? "Checked" : "Published"} ${manifest.name}@${manifest.version} with tag ${tag}.`,
    );
  }
} finally {
  if (temporaryConfig) {
    fs.rmSync(temporaryConfig.configDir, { recursive: true, force: true });
  }
}

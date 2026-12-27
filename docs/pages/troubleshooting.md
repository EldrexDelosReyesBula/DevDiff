# Troubleshooting

Each section lists a symptom, its likely causes, and a fix. Error messages from DevDiff include a message and, when available, a fix line. `--json` error output includes `code`, `message`, `retryable`, `fix`, and optional `details`.

## A CLI command fails to start

**Symptom:** `Cannot find module`, `ERR_MODULE_NOT_FOUND`, or no such file for `apps/cli/dist/index.js`.

Build the workspace before running compiled entry points:

```bash
pnpm install
pnpm build
```

Run CLI commands from the repository root with `node apps/cli/dist/index.js <command>`, or use `devdiff` if the package is linked. Commands read the project root from the process working directory, so run them from the project you want to inspect.

## Git analysis fails

**Symptom:** `Could not read the Git change set.` with fix `Check that Git is installed and the project is a repository.`

Causes and fixes:

- **Git is not installed or not on `PATH`.** Install Git and confirm `git --version` works in the same terminal.
- **The working directory is not inside a Git repository.** Change to the repository root.
- **The working directory is not a Git repository.** Run commands from a repository, or initialize one with `git init`.

**Symptom:** `Could not read the Git diff for <path>.`

Git listed the file in `--name-status` but the per-file diff failed. Check repository integrity with `git status` and `git diff --cached`. Then retry.

**Symptom:** analysis returns no records.

- The default mode reads staged changes. Stage files with `git add` or use another mode:

```bash
node apps/cli/dist/index.js analyze --working
node apps/cli/dist/index.js analyze --range "HEAD~3..HEAD"
```

- The range must name revisions that exist in the repository.
- The working tree has no differences from the index, or the range has no changed files.

**Symptom:** `Could not read the Git change set.` when using `--range`.

The range is invalid or references missing revisions. Check it with `git log --oneline --all` and `git diff --name-status <range>`.

## `generate` rejects options or input

**Symptom:** `Choose either --input or a Git analysis option, not both.` or `Choose either --working or --range, not both.`

Use one input source per invocation: `--input <file>`, `--working`, `--range <range>`, or no flag for staged changes.

**Symptom:** `Could not read <file>.`

The input file for `--input` is missing or unreadable. Check the path and permissions. Relative paths resolve from the current working directory.

**Symptom:** `The input file is not valid JSON: <file>` or `The input file does not contain valid change records.`

The file for `generate --input`, `preview`, or `release` must be a JSON array of [change records](./change-records.md). Validate it with `node apps/cli/dist/index.js preview --input <file>` and read the reported error code:

- `invalid_input` for invalid JSON or schema mismatches
- `operation_failed` when the file cannot be read

## State and configuration errors

**Symptom:** `Could not read project configuration: ...` with code `state_invalid`.

`.devdiff/config.json` is missing or cannot be read. Run `init` to create it, or restore the file if it was deleted. The `config` command reads the file directly and needs it to exist.

**Symptom:** `Project configuration is not valid JSON.` or `Project configuration is invalid.`

The file is corrupted or does not match `{ "schemaVersion": 1, "sharing": { "enabled": boolean } }`. Correct it, or rewrite it with `init` (which keeps history and resets the sharing flag to the option you pass).

**Symptom:** `Resolve the conflict markers in <path>.` with code `state_conflict`.

`.devdiff/config.json` or a file in `.devdiff/changelog/drafts/` contains Git conflict markers (`<<<<<<<`, `=======`, `>>>>>>>`). Open the file, resolve the conflict, remove all markers, and run `status` again. DevDiff does not merge mutable files automatically.

**Symptom:** `Could not save all analyzed changes to project state.`

The merge found conflicts or invalid records:

- A **conflict** means a record ID already exists in history with different content. Inspect history for that ID. Do not delete history unless you accept losing earlier data.
- An **invalid** record failed schema validation. This usually points to a bug in a custom source or a corrupted input record.

`--json` output includes a `persistence` object with `added`, `duplicates`, `conflicts`, `invalid`, and `warnings`.

**Symptom:** invalid history records or warnings in `status`.

Run `doctor` and `status` and inspect `.devdiff/state.json`. The `invalidRecords` array lists line numbers, reasons, and raw text for each skipped line. Preserve a copy of `.devdiff/` before repairing history.

**Symptom:** `Could not read changelog drafts.` or `Could not read <path>.` with `retryable: true`.

Check file permissions and that `.devdiff` is a directory, not a file.

## VS Code extension problems

**Symptom:** the DevDiff icon or view does not appear.

- Confirm `apps/vscode/dist` was built with `pnpm --filter devdiff build`, or rebuild and reinstall the VSIX with `pnpm package:vsix`.
- Open the repository in VS Code and start the `Run DevDiff extension` launch configuration (F5), or install the built VSIX with `code --install-extension devdiff-<version>.vsix`.
- The extension requires VS Code 1.85 or newer.

**Symptom:** `DevDiff: Analyze staged changes before generating a preview.`

Run `DevDiff: Analyze Changes` first. The preview uses the latest staged analysis in the current editor session; analysis results are not persisted between sessions.

**Symptom:** the view shows no changes.

The extension analyzes staged changes only. Stage files and run analysis again. Check that the target repository is the first workspace folder. If no folder is open, the extension uses the extension host process working directory.

**Symptom:** a command reports an error.

Open **View → Output** and inspect the Extension Host log. DevDiff error messages are prefixed with `DevDiff:`. Common causes are a missing `.devdiff/` directory for status commands, conflict markers, or running Git outside a repository.

## MCP server problems

**Symptom:** the client cannot start the server or reports a closed connection.

- Build it: `pnpm --filter @eldrex/mcp build`, or install `@eldrex/mcp@next` globally and use the `devdiff-mcp` binary.
- For a checkout, point the client at the absolute path of `apps/mcp/dist/stdio.js` and use `node` as the command.
- Set the server's working directory to the target project. The code uses `process.cwd()`; there is no project-root argument.
- Check stderr. The server writes diagnostics there; stdout is reserved for protocol messages.
- Build MCP dependencies with `pnpm build` or rebuild the workspace if `@eldrex/core` or `@eldrex/analyzers` changed.

**Symptom:** `devdiff_generate` fails validation for `mode: "range"`.

Pass a `range` argument with a valid Git range when `mode` is `range`. `range` is optional for `staged` and `working`.

**Symptom:** a tool returns `Could not save all analyzed changes to project state.`

Resolve merge conflicts or invalid records as described in [State and configuration errors](#state-and-configuration-errors), then retry.

## CI adapter problems

**Symptom:** `runCi` returns `ok: false` with empty records.

The adapter analyzes staged changes only. A fresh CI checkout usually has no staged changes. To analyze a commit range, use the CLI:

```bash
node apps/cli/dist/index.js analyze --range "origin/main..HEAD"
```

Build the workspace first and import `runCi` from `apps/ci/dist/index.js`, or install `@eldrex/ci@next` and import from `@eldrex/ci`.

**Symptom:** `runCi` succeeds with no staged changes but reports state errors.

`runCi` runs `state.sync` first and collects its error even when staged analysis succeeds. Check `.devdiff/config.json` and `.devdiff/changelog/drafts/` for conflict markers and permissions issues.

## Documentation site problems

**Symptom:** `pnpm docs:build` fails with an unknown icon error.

`docs/src/icons.ts` reads icons from `docs/node_modules/iconoir/icons/regular/`. Run `pnpm install` at the repository root, check the icon name at [iconoir.com](https://iconoir.com), and use an icon that exists in the regular set.

**Symptom:** a docs page is missing or shows the 404 page.

Each page needs a Markdown file under `docs/pages/`, an entry in `PAGE_META`, and membership in `NAV_GROUPS` in `docs/src/site.ts`. The Changelog page reads `CHANGELOG.md` from the repository root. Rebuild after editing.

**Symptom:** search returns no results.

Search fetches `/search-index.json` at runtime. In development or preview, confirm the file loads without a 404. The built site includes it; a host that rewrites all paths to `index.html` may break asset lookups.

## Packaging and publishing problems

**Symptom:** `pnpm package:vsix` fails before running `vsce`, or the VSIX does not activate.

- Run `pnpm install` and `pnpm --filter devdiff build` first.
- Confirm `apps/vscode/dist/index.cjs` exists. The packaging script rejects the build if the bundle requires any module other than `vscode` or a Node.js built-in.
- `pnpm package:vsix` uses the global `vsce` command. Install it with `npm install --global @vscode/vsce` if it is missing.
- VS Code requires a PNG icon. `apps/vscode/media/icon.png` is the extension icon; do not replace it with an SVG.

**Symptom:** npm publishing fails with an authentication error or missing package contents.

- `pnpm publish:npm:dry-run` validates package contents without uploading. Check that `pnpm build` succeeds first.
- Put `NPM_TOKEN` in the ignored local `.env` file or environment, or sign in with `npm login`. The publish script creates a temporary npm configuration and removes it afterward.
- The script publishes with `--tag next` and `--access public`. It does not move the npm `latest` tag.
- If a package version already exists, update the version before publishing again. Check `package.json` files and the lockfile together.

**Symptom:** Open VSX publishing fails with a missing token or duplicate version.

- Set `OPEN_VSX` in the local `.env` file or `OVSX_PAT` in the environment.
- Run `pnpm package:vsix` before `pnpm publish:openvsx` so the VSIX exists at the repository root.
- Add `--skip-duplicate` to `pnpm publish:openvsx` to ignore a version that is already published.

## Build or type-check failures

Check versions, install dependencies, and run the failing package command:

```bash
node --version
pnpm --version
pnpm install
pnpm --filter @eldrex/core typecheck
pnpm --filter @eldrex/core test
```

Requirements are Node.js 20 or newer and pnpm 9. Avoid deleting `.devdiff/` or lockfiles as a first troubleshooting step.

# Getting started

This guide installs the workspace, runs the first CLI analysis, and shows what DevDiff writes to `.devdiff/`.

## Requirements

- Node.js 20 or newer
- pnpm 9
- Git for repository analysis

When a v2 prerelease is published, install the CLI globally from npm with the `next` tag:

```bash
npm install --global @eldrex/cli@next
```

The rest of this guide runs the CLI from a repository checkout so it works without a published package. The examples use `node apps/cli/dist/index.js`. If you installed the global package, replace that prefix with `devdiff`.

## Install and build from source

Run these commands from the repository root:

```bash
pnpm install
pnpm build
```

`pnpm build` builds every package, app, and the documentation site. To build only what the CLI needs:

```bash
pnpm --filter @eldrex/core --filter @eldrex/git-source --filter @eldrex/analyzers --filter @eldrex/cli build
```

## Run the first analysis

Start in a Git repository. Stage at least one change. Running the CLI with no `--input` or mode flags reads the Git index by default.

```bash
git add src/feature.ts
node apps/cli/dist/index.js analyze
```

`analyze` prints JSON. It does not write project state:

```json
{
  "records": [
    {
      "schemaVersion": 1,
      "id": "git:sha256:...:src/feature.ts",
      "source": { "kind": "git", "id": "git" },
      "timestamp": "2026-12-27T10:00:00.000Z",
      "contentHash": "sha256:...",
      "lifecycle": "captured",
      "evidence": [
        {
          "kind": "metadata",
          "source": "git",
          "contentHash": "sha256:...",
          "observedAt": "2026-12-27T10:00:00.000Z",
          "data": {
            "path": "src/feature.ts",
            "status": "A"
          }
        }
      ],
      "relationships": { "related": [], "reverts": [], "supersedes": [] },
      "classification": { "kind": "feature", "significance": "low" },
      "summary": "Added src/feature.ts",
      "metadata": {
        "changeKind": "feature",
        "changeSignificance": "low"
      }
    }
  ],
  "warnings": [],
  "diagnostics": [],
  "cacheHits": 0
}
```

## Initialize project state

```bash
node apps/cli/dist/index.js init
```

This creates `.devdiff/config.json` and the `.devdiff/history/` directory. Existing history is left in place.

To opt in to shared state:

```bash
node apps/cli/dist/index.js init --sharing
```

Re-running `init` rewrites `config.json` with the sharing value you pass. It does not delete or rewrite history. Review [Project state](./project-state.md) before enabling sharing.

## Generate a changelog preview

`generate` reads Git changes, saves new records to `.devdiff/history/changes.jsonl`, rebuilds `.devdiff/state.json`, and prints a changelog preview.

```bash
node apps/cli/dist/index.js generate
```

Example output for one added file:

```text
# Changelog

### Added

- Added src/feature.ts

Version bump: minor (A feature change was recorded.)
State: 1 record(s) added, 0 duplicate(s).
```

The preview is printed to the terminal. DevDiff does not write `CHANGELOG.md`.

## Choose an analysis mode

Staged changes are the default. You can analyze the working tree or a revision range instead.

```bash
node apps/cli/dist/index.js generate --working
node apps/cli/dist/index.js generate --range "HEAD~3..HEAD"
```

Use `analyze` with the same flags to inspect records without writing state:

```bash
node apps/cli/dist/index.js analyze --working
node apps/cli/dist/index.js analyze --range "HEAD~3..HEAD"
```

## Inspect state and configuration

```bash
node apps/cli/dist/index.js status
node apps/cli/dist/index.js config
node apps/cli/dist/index.js doctor
```

`status` validates shared files, rebuilds `state.json`, and prints record counts. `config` prints the parsed configuration. `doctor` checks whether `.devdiff/` and the change history exist.

## Generate from a JSON file

Use `-i, --input <file>` to preview a changelog from existing change records without writing project state:

```bash
node apps/cli/dist/index.js generate --input ./changes.json
```

The file must contain a JSON array that matches the [change record schema](./change-records.md). This mode does not write `.devdiff/`.

## Next steps

- Read the [CLI reference](./cli.md) for every command, option, output shape, and exit code.
- Install the [VS Code extension](./vscode.md) from a VSIX or use the [MCP server](./mcp.md).
- Check [Troubleshooting](./troubleshooting.md) if a command fails.

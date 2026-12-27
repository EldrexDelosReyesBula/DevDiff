# DevDiff

DevDiff reads Git changes, stores evidence-backed change records under `.devdiff/`, and turns active records into reviewable changelog entries and a SemVer suggestion.

DevDiff v2 is a TypeScript monorepo with one core engine and thin interfaces: CLI, VS Code extension, MCP server, and CI adapter. It is local-first, deterministic by default, and open source under the [MIT License](./LICENSE).

> Status: v2 prerelease (`2.0.0-alpha.0`). Git analysis is file-level and deterministic. AI providers are optional in the design but not implemented yet. The VS Code extension can be packaged as a VSIX, and the npm packages are prepared for prerelease publishing under the `next` tag. No public npm or Open VSX publish has been performed yet. See the [roadmap](./docs/pages/roadmap.md) for current scope and limits.

## What it does

1. **Analyze** staged, working-tree, or revision-range Git changes.
2. **Record** one JSON change record per changed file in `.devdiff/history/changes.jsonl`.
3. **Rebuild** a derived snapshot in `.devdiff/state.json`.
4. **Generate** categorized changelog entries and a SemVer suggestion.

DevDiff does not write `CHANGELOG.md`, commit files, or push to a remote. State is stored locally by default; sharing is opt-in with `init --sharing`.

## Requirements

- Node.js 20 or newer
- pnpm 9
- Git

## Quick start

When a `next` prerelease is published, install the CLI globally:

```bash
npm install --global @eldrex/cli@next
```

To run the current source tree, build it from a checkout:

```bash
pnpm install
pnpm build
```

Then, inside a Git repository with at least one staged change, run `devdiff` if the CLI is installed globally, or use the built entry point:

```bash
node /path/to/DevDiff/apps/cli/dist/index.js analyze
node /path/to/DevDiff/apps/cli/dist/index.js init
node /path/to/DevDiff/apps/cli/dist/index.js generate
```

`analyze` prints JSON and does not write state. `generate` saves new records to `.devdiff/`, rebuilds `state.json`, and prints a changelog preview:

```text
# Changelog

### Added

- Added src/feature.ts

Version bump: minor (A feature change was recorded.)
State: 1 record(s) added, 0 duplicate(s).
```

Other commands:

```bash
node apps/cli/dist/index.js status
node apps/cli/dist/index.js sync
node apps/cli/dist/index.js doctor
node apps/cli/dist/index.js config
node apps/cli/dist/index.js generate --working
node apps/cli/dist/index.js generate --range "HEAD~3..HEAD"
node apps/cli/dist/index.js preview --input records.json
node apps/cli/dist/index.js release --input records.json
```

Add global `--json` for machine-readable results and errors. Errors set exit code `1`.

## Interfaces

| Interface | Location | Scope |
| --- | --- | --- |
| [CLI](./docs/pages/cli.md) | `apps/cli` | All core operations: init, status, sync, doctor, analyze, generate, preview, release, config |
| [VS Code extension](./docs/pages/vscode.md) | `apps/vscode` | Sidebar for staged analysis, change details, changelog preview, state refresh |
| [MCP server](./docs/pages/mcp.md) | `apps/mcp` | Stdio server with `devdiff_status` and `devdiff_generate` |
| [CI adapter](./docs/pages/ci.md) | `apps/ci` | `runCi(projectRoot, core?)` for scripted staged analysis and changelog output |

## Project state

```text
.devdiff/
  config.json            Project settings
  history/
    changes.jsonl        Append-only change history (source of truth)
  state.json             Derived snapshot, rebuilt from history
```

- State stays local unless you commit it yourself. DevDiff never commits or pushes.
- `history/changes.jsonl` is append-only. `state.json` can always be rebuilt.
- Conflict markers in `.devdiff/config.json` and `.devdiff/changelog/drafts/*` are rejected with a fix.
- See [Project state](./docs/pages/project-state.md) and [Change records](./docs/pages/change-records.md) for schemas and recovery.

## Workspace

| Path | Package | Role |
| --- | --- | --- |
| `packages/core` | `@eldrex/core` | Contracts, operations, state, analysis, changelog, plugin runtime |
| `apps/cli` | `@eldrex/cli` | Command-line interface |
| `apps/vscode` | `devdiff` | VS Code extension and VSIX package |
| `apps/mcp` | `@eldrex/mcp` | MCP stdio server |
| `apps/ci` | `@eldrex/ci` | CI adapter |
| `plugins/git` | `@eldrex/git-source` | Git change source |
| `plugins/analyzers` | `@eldrex/analyzers` | Text change analyzer |
| `plugins/outputs` | `@eldrex/output-plugins` | Markdown and JSON output plugins |
| `docs` | `@eldrex/docs` | Static documentation site and Markdown pages |
| `legacy` | — | Preserved v1 source for reference |

## Documentation

The documentation markdown is in [`docs/pages`](./docs/pages). The site is a static multi-page build with pre-rendered HTML, search, light and dark themes, and Markdown endpoints for AI tools.

```bash
pnpm docs:dev       # local development server
pnpm docs:build     # static site in docs/dist
pnpm docs:preview   # preview the built site
```

The build generates clean page routes, per-page `/<slug>.md` files, `/llms.txt`, `/llms-full.txt`, `/search-index.json`, `/sitemap.xml`, and `/robots.txt`. See [AI access](./docs/pages/ai.md) for endpoints and MCP setup.

Start reading:

- [Overview](./docs/pages/overview.md)
- [Getting started](./docs/pages/getting-started.md)
- [Architecture](./docs/pages/architecture.md)
- [Plugins](./docs/pages/plugins.md)
- [Writing standard](./docs/pages/writing.md)
- [Troubleshooting](./docs/pages/troubleshooting.md)
- [Changelog](./CHANGELOG.md)

## Development

```bash
pnpm install
pnpm test
pnpm typecheck
pnpm build
pnpm lint
```

Use `pnpm format` to format with Prettier. Every meaningful v2 change must update [`CHANGELOG.md`](./CHANGELOG.md) under the single `## 2.0` section. Do not add new version headings for v2 work. Read [CONTRIBUTING.md](./CONTRIBUTING.md) before opening a pull request.

## Packaging and publishing

```bash
pnpm package:vsix            # Build and write devdiff-<version>.vsix to the repository root
pnpm publish:npm:dry-run     # Validate npm package contents without uploading
pnpm publish:npm             # Publish @eldrex/* prereleases with the npm next tag
pnpm publish:openvsx         # Publish the VSIX to Open VSX as ebula.devdiff
```

The npm packages publish under the `next` dist-tag so npm `latest` stays at `1.9.0`. Open VSX and npm tokens are read from the ignored local `.env` file, or from `NPM_TOKEN`, `OPEN_VSX`, and `OVSX_PAT` in the environment. Copy `.env.example` to `.env` and fill in local values. Never commit `.env` or paste token values into issues, pull requests, or logs.

The VSIX bundles `@eldrex/*` into `dist/index.cjs`, so it has no runtime npm dependencies and installs from a local file with `code --install-extension devdiff-<version>.vsix`.

## Security and conduct

- Report vulnerabilities privately as described in [SECURITY.md](./SECURITY.md).
- Participation is governed by the [Code of Conduct](./CODE_OF_CONDUCT.md).
- License: [MIT](./LICENSE).

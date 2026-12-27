# Roadmap and status

DevDiff v2 is a prerelease at `2.0.0-alpha.0`. The v2 changelog keeps a single `## 2.0` section instead of adding version headings. This page separates what works today from what is planned. Completed work is recorded in the [Changelog](/changelog/); this page describes current scope and intended direction.

## Works today

### Core

- Change record, evidence, lifecycle, relationship, classification, and changelog entry schemas
- Operation registry with Zod input and output validation and normalized errors
- `project.init`, `project.doctor`, `project.config`, `state.rebuild`, `state.sync`, `state.merge`, `changelog.generate`, and `analysis.analyze` (when a source is configured)
- Append-only `changes.jsonl` history with deduplication, conflict detection, invalid record reporting, and rebuildable `state.json`
- Conflict-marker validation for `.devdiff/config.json` and `.devdiff/changelog/drafts/*`
- Analysis pipeline with level ordering, per-step timeout, cancellation check, in-memory cache, and analyzer failure isolation
- Deterministic classification from Git status, changelog category mapping, noise and duplicate filtering, and SemVer suggestions
- Plugin runtime with manifest validation, trust-tier rules, capability grants, sandbox hook, disable/revoke, and audit log

### Interfaces

- **CLI**: `init`, `status`, `sync`, `doctor`, `analyze`, `generate`, `preview`, `release`, `config`; `--input`, `--working`, `--range`, `--sharing`, global `--json`, exit code `1` on errors
- **VS Code**: `devdiff.changes` view, status, staged analysis, change details, changelog preview, state refresh, bundled VSIX package
- **MCP**: stdio server with `devdiff_status` and `devdiff_generate` for staged, working-tree, and range changes
- **CI**: `runCi(projectRoot, core?)` with state sync, staged analysis, and changelog generation

### Plugins

- Built-in Git source, text change analyzer, Markdown output, and JSON output manifests

### Documentation

- Static pre-rendered documentation site built with Vite, with Iconoir icons, light and dark themes, client-side search over `search-index.json`, and responsive navigation
- Machine-readable endpoints: `/llms.txt`, `/llms-full.txt`, per-page `/<slug>.md`, `/search-index.json`, `/sitemap.xml`, `/robots.txt`
- Open-source project files: `LICENSE` (MIT), `README.md`, `CONTRIBUTING.md`, `SECURITY.md`, `CODE_OF_CONDUCT.md`, and `CHANGELOG.md`
- Official v2 logo assets for the documentation site, Open Graph card, and VS Code extension icon

### Distribution

- VSIX package script that bundles `@eldrex/*` into `dist/index.cjs` so the extension installs without runtime npm dependencies
- Package metadata, README files, and publish metadata for `@eldrex/core`, `@eldrex/cli`, `@eldrex/mcp`, `@eldrex/ci`, `@eldrex/git-source`, `@eldrex/analyzers`, and `@eldrex/output-plugins`
- npm publish script that uses the `next` dist-tag and keeps `latest` at `1.9.0`
- Open VSX publish script for `ebula.devdiff` and an `.env.example` file that lists token variable names without values
- No public npm or Open VSX publish has been performed yet

## Partial

| Area | Implemented | Not yet implemented |
| --- | --- | --- |
| Shared project state | `config.json`, `history/changes.jsonl`, `state.json`, conflict checks | Sessions, project context, changelog draft persistence, release state, migrations beyond schema version 1 |
| Plugins | Manifest schema, runtime policy, grants, audit log, built-in plugins | Discovery and loading from CLI, signature or registry verification, sandbox implementation, resource limits, enforcement of path/domain/executable allowlists |
| Plugin manifest permissions | Blocks validated for filesystem, network, shell, workspace | Enforcement of scope values and allowlists at execution time |
| Analysis levels | Metadata level and status-based structure heuristic | Syntax, symbol, import, call-graph, and context analysis |
| Changelog | Category mapping, filtering, dedupe, SemVer suggestion, Markdown rendering | Draft persistence, review lifecycle commands, release finalization, version file updates |
| CLI | Core commands, JSON output | `recap`, `explain`, watch mode, shell completion, plugin commands, shared operation for the analyze → merge → rebuild → generate workflow |
| VS Code | Sidebar, commands, preview, bundled VSIX | Settings, file watcher, working-tree and range modes, public listing |
| MCP | Two tools over stdio | Resources, prompts, per-call project root |
| CI | Script adapter for staged changes | Packaged workflow templates, persistence to `.devdiff/`, range mode |
| AI | Optional boundary defined in contracts and plans | Provider plugins, model routing, prompts, caching, structured output validation |

## Planned sequence

The rebuild plan defines eight phases. Status reflects this repository:

| Phase | Scope | Status |
| --- | --- | --- |
| 0 | Architecture and contracts | Mostly done; public docs cover contracts and operations |
| 1 | Change model and state | Core done; migrations and richer shared state pending |
| 2 | Analysis pipeline | Pipeline, cache, timeouts, deterministic fallback done; deeper analyzers pending |
| 3 | Changelog and version engine | Entry generation and SemVer suggestion done; draft persistence and release flow pending |
| 4 | CLI | Core commands done; `recap`, `explain`, completion, and richer E2E coverage pending |
| 5 | Plugin runtime | In-process runtime and policy done; sandbox, limits, scope enforcement, loading pending |
| 6 | Integrations | Git, analyzers, outputs, VS Code, MCP, and CI adapters done; AI provider plugins pending |
| 7 | Shared project state | Opt-in flag, history, snapshot, conflict checks done; cross-computer workflows and broader layout pending |
| 8 | Hardening | Ongoing; cross-platform, performance, migration, and security test expansion remains |

## Near-term work

1. Persist shared workflow logic in one core operation so CLI, MCP, CI, and VS Code stay aligned.
2. Enforce plugin permission scopes and add a sandbox implementation before loading community plugins.
3. Add a project context and richer shared state layout with migrations.
4. Expand analyzers beyond file status while keeping deterministic fallbacks.
5. Add AI provider plugins behind the existing plugin policy with deterministic fallback.
6. Publish the prepared npm prerelease and Open VSX package, and add CI release automation.

## Out of scope

DevDiff is not a coding agent, project manager, or analytics suite. It does not automatically commit or push state, and it does not write changelog files without an explicit user action in a future feature.

## Where details live

- Completed changes: [Changelog](/changelog/) and `CHANGELOG.md`
- Architecture and contracts: [Architecture](./architecture.md), [Change records](./change-records.md), [Plugins](./plugins.md)
- Privacy and security reporting: [AI access](./ai.md) and [SECURITY.md](https://github.com/EldrexDelosReyesBula/DevDiff/blob/main/SECURITY.md)
- Current commands and limits: [CLI](./cli.md), [VS Code](./vscode.md), [MCP](./mcp.md), [CI](./ci.md)

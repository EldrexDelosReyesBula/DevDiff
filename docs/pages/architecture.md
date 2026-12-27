# Architecture

DevDiff uses one core engine with thin interfaces and optional plugins. The v2 repository is a TypeScript monorepo built with pnpm and Turborepo.

## Repository layout

| Path | Package | Responsibility |
| --- | --- | --- |
| `packages/core` | `@eldrex/core` | Contracts, operations, error model, events, state store, analysis pipeline, changelog engine, and plugin runtime |
| `apps/cli` | `@eldrex/cli` | Command-line interface and JSON record input |
| `apps/vscode` | `devdiff` | VS Code sidebar, commands, change details, changelog preview, and VSIX package |
| `apps/mcp` | `@eldrex/mcp` | Model Context Protocol server over standard input and output |
| `apps/ci` | `@eldrex/ci` | Script adapter for CI workflows |
| `plugins/git` | `@eldrex/git-source` | Git source that reads staged, working-tree, and range changes |
| `plugins/analyzers` | `@eldrex/analyzers` | Text change analyzer and its plugin manifest |
| `plugins/outputs` | `@eldrex/output-plugins` | Markdown and JSON output plugins |
| `docs` | `@eldrex/docs` | Documentation source and static site generator |
| `legacy` | — | Preserved v1 source for reference |

## Core boundaries

The core owns:

- Change records, evidence, lifecycles, and relationships
- Classification and state validation
- Append-only change history and derived snapshots
- The analysis pipeline and deterministic analyzer
- Changelog entries, categories, and SemVer suggestions
- Operations, errors, events, cancellation, and diagnostics
- Plugin contracts, permission policy, runtime, and audit log

The core does not own:

- A specific Git implementation (the Git plugin calls `git`)
- A specific AI provider (no provider is implemented in this prerelease)
- Any IDE, protocol server, or CI runner
- Any output format or external storage service

## Operations

`createDevDiffCore(options)` registers the built-in operations on an `OperationRegistry`. `analysis.analyze` is registered only when a source is provided.

| Operation | Input | Output |
| --- | --- | --- |
| `project.init` | `{ sharingEnabled?: boolean }` | `{ initialized, projectRoot, sharingEnabled }` |
| `project.doctor` | `{}` | `{ ok, checks[] }` |
| `project.config` | `{}` | `{ schemaVersion, sharing: { enabled } }` |
| `state.rebuild` | `{}` | Change state snapshot |
| `state.sync` | `{}` | Change state snapshot |
| `state.merge` | `{ records: ChangeRecord[] }` | Merge result with added, duplicates, conflicts, invalid counts |
| `changelog.generate` | `{ records: ChangeRecord[] }` | Changelog engine result |
| `analysis.analyze` | `{ source, request }` | `{ records, warnings, diagnostics, cacheHits }` |

Every operation call takes an `OperationContext` with:

- `projectRoot`: absolute path to the target project
- `requestId`: caller-supplied identifier used in events
- `signal` (optional): `AbortSignal` for cancellation

### Execution model

`DevDiffCore.execute(name, input, context)` publishes a `core.operation.started` event, runs the handler through `OperationRegistry`, publishes `core.operation.completed` or `core.operation.failed`, and returns an `OperationResult`.

- Input and output are validated with Zod schemas.
- A handler returns a value or throws. Thrown `DevDiffError` values keep their code, fix, details, and retryable flag.
- Other errors become `internal` errors.
- Invalid input returns `invalid_input` with flattened issue details.
- An unregistered operation name returns `operation_not_found`.
- Results use the shape `{ ok: true, value, warnings, diagnostics }` or `{ ok: false, error }`.

The registry validates that handlers return valid output, but a schema failure during that check is reported with the same `invalid_input` path as input validation.

### Errors

`DevDiffError` carries a stable code, a message, an optional fix, optional details, and a `retryable` flag.

| Code | Meaning |
| --- | --- |
| `invalid_input` | Operation input or JSON record file failed validation |
| `operation_not_found` | No operation is registered under that name |
| `operation_failed` | Git, file, analysis, timeout, or cancellation failure |
| `plugin_denied` | Invalid manifest, undeclared capability, missing grant, or isolation violation |
| `plugin_failed` | Plugin activation or execution threw an error |
| `state_invalid` | Project files or history could not be read or validated |
| `state_conflict` | A mutable shared file contains conflict markers |
| `internal` | Unexpected error without a specific code |

### Events

`DevDiffCore.getEventBus()` exposes `subscribe(type, listener)` for these events:

| Type | Extra fields |
| --- | --- |
| `core.operation.started` | `operation` |
| `core.operation.completed` | `operation` |
| `core.operation.failed` | `operation`, `code` |
| `change.recorded` | `changeId` |
| `state.invalid` | `reason` |

Every event includes `requestId` and an ISO timestamp. The bus supports synchronous and asynchronous listeners.

## Analysis pipeline

`AnalysisPipeline` connects an `AnalysisSource` to zero or more `AnalysisAnalyzer` instances.

1. Check `context.signal`. If it is already aborted, fail with `operation_failed`.
2. Read records from the source with a timeout (10 seconds by default).
3. Validate each source record against `changeRecordSchema`. Invalid records are skipped with a warning and diagnostic.
4. For each valid record, run analyzers in level order: `metadata`, `structure`, `context`, `interpretation`.
5. For each analyzer, look up the cache key `${level}:${analyzer.name}:${record.contentHash}`. A cache hit merges the cached update and increments `cacheHits`.
6. On a cache miss, run the analyzer with the same timeout, merge its update, and cache it.
7. If an analyzer throws or times out, record a warning and diagnostic and keep the record from earlier levels.

Updates merge `evidence` by appending, `relationships` by appending each list, `metadata` by object merge, and replace `classification` and `summary`. The default cache is an in-memory map for the lifetime of the pipeline instance.

The default analyzer is `DeterministicAnalyzer` at the `metadata` level. It parses `metadata.changeKind` and `metadata.changeSignificance` into `classification` when both are valid.

### Processing levels

| Level | Purpose | Status in v2 |
| --- | --- | --- |
| Metadata | Names, paths, status, timestamps, hashes | Implemented |
| Structure | Syntax, symbols, imports, signatures | Planned |
| Context | Relationships, modules, dependencies | Planned |
| Interpretation | Meaning and changelog wording | Planned; AI providers are optional |

Use the lowest level that resolves a change.

## Changelog engine

`ChangelogEngine.generate(records)` filters, maps, and deduplicates records:

- Skips a record when it has no classification, `significance: none`, `metadata.noise: true`, or no summary.
- Maps classification kind to category: `feature` → Added, `fix` → Fixed, `security` → Security, `removed` → Removed, `deprecated` → Deprecated, and all other kinds → Changed.
- Skips duplicate record IDs and duplicate `contentHash` values, with a warning for each skip.
- Builds an entry with ID `changelog:<record id>`, the record summary as the title, evidence references, lifecycle `drafted`, and source metadata.
- Suggests a version bump from meaningful records: any `breaking` significance → `major`; otherwise any `feature` → `minor`; otherwise `patch`; no meaningful records → `none`.

The engine does not write files. The CLI, VS Code extension, MCP server, and CI adapter call it through the `changelog.generate` operation.

## State engine

`ChangeStateStore` reads and writes `.devdiff/history/changes.jsonl` and `.devdiff/state.json`. `SharedStateManager` adds conflict-marker checks on mutable files before rebuilding the snapshot. See [Project state](./project-state.md) for file formats, merge rules, and recovery.

## Plugin runtime

`PluginRuntime` validates manifests, enforces trust-tier isolation rules, checks declared capabilities and grants, records an audit entry for each execution, and supports grant, disable, and revoke. It is part of the core library. The CLI, VS Code extension, MCP server, and CI adapter construct `GitSource` and `TextChangeAnalyzer` directly and do not load external plugins yet. See [Plugins](./plugins.md).

## Interface boundaries

The CLI, VS Code extension, MCP server, and CI adapter all create the same core with the Git source and text analyzer. Each interface only:

- Parses its own arguments or tool inputs
- Builds the `OperationContext`
- Calls core operations
- Renders output for its environment
- Chooses which workflow to run

Interfaces do not reimplement classification, changelog mapping, merge logic, or error codes. The CLI and MCP server duplicate the "analyze, merge, rebuild, filter active records, generate" sequence instead of calling one shared operation; this is a current limitation documented in the [Roadmap](./roadmap.md).

## Design rules

- One core engine; interfaces do not duplicate engine logic.
- Code establishes facts; AI interprets facts and is optional.
- No fabricated changelog entries and no silent history loss.
- No silent permission expansion; plugins cannot bypass core policy.
- No credentials in shared state and no sharing without explicit opt-in.
- Avoid unnecessary AI or parsing work.

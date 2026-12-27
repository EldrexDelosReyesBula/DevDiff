# DevDiff

DevDiff is a change-intelligence system that records, analyzes, and documents software changes.

The rebuild uses one core engine with thin interfaces and optional plugins.

## Development

Requirements:

- Node.js 20 or newer
- pnpm 9

Install dependencies:

```bash
pnpm install
```

Run tests:

```bash
pnpm test
```

Run type checks:

```bash
pnpm typecheck
```

Build the workspace:

```bash
pnpm build
```

## Workspace

- `packages/core`: core contracts, operations, state, analysis, changelog, and plugin runtime
- `apps/cli`: command-line interface
- `plugins/git`: Git source adapter
- `plugins/analyzers`: text change analyzer
- `plugins/outputs`: Markdown and JSON output plugins
- `plans`: source plans and canonical rebuild plan
- `docs`: architecture and development documentation
- `legacy`: preserved v1 source for reference

## State

DevDiff stores local state under `.devdiff/`.

Sharing is opt-in. When enabled, DevDiff uses append-only JSONL records and derived snapshots on the same Git branch as the project. DevDiff does not automatically commit or push state.

## Documentation

- [Documentation home](./docs/pages/overview.md)
- [Getting started](./docs/pages/getting-started.md)
- [VS Code](./docs/pages/vscode.md)
- [MCP](./docs/pages/mcp.md)
- [Architecture](./docs/pages/architecture.md)
- [CLI](./docs/pages/cli.md)
- [Project state](./docs/pages/project-state.md)
- [Plugins](./docs/pages/plugins.md)
- [Writing standard](./docs/pages/writing.md)
- [Troubleshooting](./docs/pages/troubleshooting.md)
- [Changelog](./CHANGELOG.md)
- [Canonical rebuild plan](./plans/06-canonical-rebuild.md)

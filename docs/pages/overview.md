# DevDiff

DevDiff reads Git changes, stores evidence-backed change records under `.devdiff/`, and turns active records into reviewable changelog entries.

## What DevDiff does

- Analyzes staged, working-tree, or revision-range changes from Git.
- Stores one JSON change record per changed file in an append-only history.
- Rebuilds a derived snapshot from that history.
- Generates categorized changelog entries and a SemVer suggestion.
- Uses one core engine for the CLI, VS Code extension, MCP server, and CI adapter.

DevDiff v2 is a prerelease. The packages version as `2.0.0-alpha.0`, and npm prereleases publish under the `next` tag. Generating a changelog preview does not write `CHANGELOG.md`, commit files, or push to a remote.

## Workflow

1. **Analyze** Git changes with the CLI, VS Code extension, MCP server, or CI adapter.
2. **Record** each change with a stable ID, content hash, source evidence, and classification in `.devdiff/`.
3. **Generate** a changelog preview and version bump suggestion from active records.

The first release of the v2 engine uses deterministic, file-level analysis. It classifies added files as features, deleted files as removed, and other statuses as `other`. AI providers are planned but not part of this prerelease. See [Roadmap and status](./roadmap.md) for the current scope.

## Choose an interface

| Interface | Use it for | Current scope |
| --- | --- | --- |
| [CLI](./cli.md) | Local analysis, state management, and changelog generation | All core operations |
| [VS Code extension](./vscode.md) | Reviewing staged changes in the editor | Staged changes only; install from a VSIX |
| [MCP server](./mcp.md) | Letting MCP clients read status and run Git analysis | `devdiff_status`, `devdiff_generate` |
| [CI adapter](./ci.md) | Running staged analysis from a script | Staged changes only |

Each interface calls the shared core. Git analysis works without AI.

## Project state

DevDiff stores project state under `.devdiff/`:

```text
.devdiff/
  config.json
  history/
    changes.jsonl
  state.json
```

- `config.json` stores the schema version and sharing setting.
- `history/changes.jsonl` is the append-only source of truth.
- `state.json` is a derived snapshot that can be rebuilt.

State stays local by default. Sharing is opt-in through `init --sharing`. DevDiff never commits or pushes state for you. See [Project state](./project-state.md) for storage, merge, and conflict rules.

## Start here

- [Getting started](./getting-started.md) covers installation, the first CLI run, and state creation.
- [CLI reference](./cli.md) lists every command, option, output shape, and exit code.
- [VS Code extension](./vscode.md) covers VSIX installation, sidebar commands, and packaging.
- [Architecture](./architecture.md) explains core boundaries, operations, and the analysis pipeline.
- [AI access](./ai.md) lists Markdown endpoints, `llms.txt`, and MCP usage.

## Source and license

DevDiff is open source under the [MIT License](https://github.com/EldrexDelosReyesBula/DevDiff/blob/main/LICENSE). Report bugs and request changes in the [GitHub repository](https://github.com/EldrexDelosReyesBula/DevDiff).

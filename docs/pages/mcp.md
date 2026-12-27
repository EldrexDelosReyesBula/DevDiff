# MCP server

DevDiff provides a Model Context Protocol server over standard input and output. MCP clients can read project state and run Git analysis from DevDiff.

## Requirements

- Node.js 20 or newer
- Git
- A Git repository as the server's working directory

## Install

### From an npm prerelease

When a v2 prerelease is published, install the package globally with the `next` tag:

```bash
npm install --global @eldrex/mcp@next
```

The package exposes the `devdiff-mcp` binary. Configure the MCP client to run it:

```json
{
  "mcpServers": {
    "devdiff": {
      "type": "stdio",
      "command": "devdiff-mcp"
    }
  }
}
```

### From a repository checkout

From the DevDiff repository root:

```bash
pnpm install
pnpm --filter @eldrex/mcp build
```

For a VS Code workspace, add a `.mcp.json` file at the workspace root and replace the example path with the absolute path to your DevDiff checkout:

```json
{
  "mcpServers": {
    "devdiff": {
      "type": "stdio",
      "command": "node",
      "args": ["C:/path/to/DevDiff/apps/mcp/dist/stdio.js"]
    }
  }
}
```

## Configure an MCP client

The server uses `process.cwd()` as the target project. Set the client's working directory to the project you want to inspect.

VS Code starts workspace MCP servers with the workspace root as the working directory. Other MCP clients use different configuration formats. Set their equivalent working-directory option to the target project. See the [VS Code MCP configuration reference](https://code.visualstudio.com/docs/agents/reference/mcp-configuration) for supported fields and file locations.

To run the DevDiff repository itself as the target project, run from the repository root:

```bash
pnpm mcp:start
```

`pnpm mcp:start` runs `node apps/mcp/dist/stdio.js` with the repository root as the working directory.

## Tools

The server registers two tools.

### `devdiff_status`

Loads and validates local project state. Takes no arguments.

It runs the `state.sync` operation:

- Checks `.devdiff/config.json` and `.devdiff/changelog/drafts/*` for conflict markers.
- Rebuilds `.devdiff/state.json` from `.devdiff/history/changes.jsonl`.
- Returns the `ChangeStateSnapshot` as JSON text.

The result includes `records`, `activeRecordIds`, `invalidRecords`, and `warnings`. An empty or missing `.devdiff/` returns an empty snapshot.

### `devdiff_generate`

Analyzes Git changes, saves new records to local project state, and returns a changelog preview. It does not write a changelog file, commit, or push.

| Argument | Values | Default | Description |
| --- | --- | --- | --- |
| `mode` | `staged`, `working`, `range` | `staged` | Git changes to analyze |
| `range` | Git revision range | none | Required when `mode` is `range` |

Example request for a revision range:

```json
{
  "mode": "range",
  "range": "HEAD~3..HEAD"
}
```

The tool:

1. Runs `analysis.analyze` for the selected Git mode.
2. Merges records into `.devdiff/history/changes.jsonl` when at least one record was analyzed.
3. Rebuilds `.devdiff/state.json`.
4. Filters to records from this analysis that are still active.
5. Runs `changelog.generate` and returns the combined result.

Successful responses contain pretty-printed JSON text:

```json
{
  "analysis": {
    "recordsAnalyzed": 1,
    "warnings": [],
    "diagnostics": [],
    "cacheHits": 0
  },
  "persistence": {
    "added": 1,
    "duplicates": 0,
    "conflicts": 0,
    "invalid": 0,
    "warnings": []
  },
  "state": {
    "records": 1,
    "activeRecords": 1,
    "invalidRecords": 0,
    "warnings": []
  },
  "changelog": {
    "entries": [],
    "versionBump": "minor",
    "versionReason": "A feature change was recorded.",
    "warnings": [],
    "diagnostics": []
  }
}
```

When no records were analyzed, `persistence` and `state` are `null`.

## Errors

Tool failures return MCP tool errors (`isError: true`) with a message and, when available, a fix. Sources of errors include:

- Missing `range` when `mode` is `range` (input validation)
- Git not installed or the working directory is not a Git repository
- Invalid Git revision range
- Conflict or invalid records while saving analyzed changes
- State read or validation failures

If saving fails because of conflicts or invalid records, the error text is:

```text
Could not save all analyzed changes to project state.
<persistence warnings>
```

The server writes diagnostics to `stderr`. `stdout` is reserved for MCP protocol messages. Do not add logging to `stdout`.

## Test the server

The MCP package tests start the built stdio server, negotiate the protocol, list tools, and call both tools against temporary Git repositories:

```bash
pnpm --filter @eldrex/mcp test
```

## Current limitations

- Two tools only: `devdiff_status` and `devdiff_generate`.
- No MCP resources or prompts.
- No plugin loading or AI provider calls.
- No file output, commits, or pushes.
- The server uses the process working directory. There is no per-call project root argument.

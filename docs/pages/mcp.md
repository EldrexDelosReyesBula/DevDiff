# MCP

DevDiff provides a Model Context Protocol (MCP) server over standard input and output. It exposes project status and Git change analysis to MCP clients.

## Requirements

- Node.js 20 or newer
- A Git repository opened as the MCP client's workspace
- Dependencies installed in the DevDiff repository

## Build

From the DevDiff repository root:

```bash
pnpm install
pnpm --filter @eldrex/mcp build
```

## Configure a client

In VS Code, add the server to a workspace-root `.mcp.json`. Build the MCP server first, then replace the example path with the absolute path to your DevDiff checkout:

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

The MCP process must run with the target Git project as its working directory because DevDiff reads the current directory. VS Code's workspace-root `.mcp.json` uses the workspace as its working directory. Other MCP clients use different configuration formats; set their equivalent `cwd` or working-directory option to the target project. See the [VS Code MCP configuration reference](https://code.visualstudio.com/docs/agents/reference/mcp-configuration) for supported locations and fields.

To run the DevDiff repository itself as the target project, run `pnpm mcp:start` from the DevDiff repository root. For another project, configure the client to run Node.js with the built `stdio.js` entry point and use that project's root as its working directory.

## Tools

### `devdiff_status`

Loads and validates local project history under `.devdiff/`. Takes no arguments.

### `devdiff_generate`

Analyzes Git changes, stores deduplicated records in local project state, and returns a changelog preview. It does not write a changelog file.

| Argument | Values                       | Default  | Description                  |
| -------- | ---------------------------- | -------- | ---------------------------- |
| `mode`   | `staged`, `working`, `range` | `staged` | Git changes to analyze       |
| `range`  | Git revision range           | —        | Required for `mode: "range"` |

Example range request:

```json
{
  "mode": "range",
  "range": "HEAD~3..HEAD"
}
```

Errors are returned as MCP tool errors with a message and, when available, a suggested fix. The server writes diagnostics to stderr so stdout remains available for MCP messages.

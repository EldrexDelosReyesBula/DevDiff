# @eldrex/mcp

Model Context Protocol server for DevDiff over standard input and output. It exposes the `devdiff_status` and `devdiff_generate` tools.

## Install

DevDiff 2.0 prereleases use the npm `next` tag:

```bash
npm install --global @eldrex/mcp@next
```

## Configure an MCP client

Set the client working directory to the Git repository you want to inspect. The server uses the process working directory as the project root.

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

Start the server from a checkout with `node apps/mcp/dist/stdio.js` or the installed `devdiff-mcp` binary. See the [MCP server guide](https://github.com/EldrexDelosReyesBula/DevDiff/blob/main/docs/pages/mcp.md) for tool inputs and outputs.

## Requirements

- Node.js 20 or newer
- A Git repository as the working directory

## License

MIT.

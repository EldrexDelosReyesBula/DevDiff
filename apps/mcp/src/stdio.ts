#!/usr/bin/env node
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import { createMcpServer } from "./index";

serveStdio(() => createMcpServer(process.cwd()), {
  onerror: (error) => {
    console.error("DevDiff MCP server failed:", error.message);
  },
});

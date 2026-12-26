import { describe, expect, it } from "vitest";
import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { createMcpServer } from "../src";

describe("MCP adapter", () => {
  it("lists tools and returns project status", async () => {
    const projectRoot = await fs.mkdtemp(
      path.join(os.tmpdir(), "devdiff-mcp-"),
    );
    try {
      const server = createMcpServer(projectRoot);
      const list = (await server.handle({
        jsonrpc: "2.0",
        id: 1,
        method: "tools/list",
      })) as { result: { tools: Array<{ name: string }> } };
      expect(list.result.tools.map((tool) => tool.name)).toContain(
        "devdiff_generate",
      );

      const status = (await server.handle({
        jsonrpc: "2.0",
        id: 2,
        method: "tools/call",
        params: { name: "devdiff_status" },
      })) as { result: { content: Array<{ text: string }> } };
      expect(status.result.content[0].text).toContain('"ok": true');
    } finally {
      await fs.rm(projectRoot, { recursive: true, force: true });
    }
  });
});

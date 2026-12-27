import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";
import { describe, expect, it } from "vitest";
import { execFile } from "node:child_process";
import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);
const packageRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
const serverEntry = path.join(packageRoot, "dist", "stdio.js");

async function git(projectRoot: string, ...args: string[]): Promise<void> {
  await execFileAsync("git", args, {
    cwd: projectRoot,
    encoding: "utf8",
  });
}

async function gitProject(): Promise<string> {
  const projectRoot = await fs.mkdtemp(path.join(os.tmpdir(), "devdiff-mcp-"));
  await git(projectRoot, "init", "--quiet");
  await git(projectRoot, "config", "user.name", "DevDiff Test");
  await git(projectRoot, "config", "user.email", "devdiff-test@example.com");
  await fs.writeFile(path.join(projectRoot, "base.txt"), "base\n", "utf8");
  await git(projectRoot, "add", "base.txt");
  await git(projectRoot, "commit", "--quiet", "-m", "Initial commit");
  return projectRoot;
}

async function withClient<T>(
  projectRoot: string,
  callback: (client: Client) => Promise<T>,
): Promise<T> {
  const client = new Client({
    name: "devdiff-integration-test",
    version: "1.0.0",
  });
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [serverEntry],
    cwd: projectRoot,
    stderr: "pipe",
  });

  await client.connect(transport);
  try {
    return await callback(client);
  } finally {
    await client.close();
  }
}

function readToolText(result: {
  content: Array<{ type: string; text?: string }>;
}): string {
  const text = result.content.find((item) => item.type === "text")?.text;
  if (!text) {
    throw new Error("The MCP tool did not return text content.");
  }
  return text;
}

describe("DevDiff MCP stdio server", () => {
  it("negotiates the protocol and reports project state", async () => {
    const projectRoot = await gitProject();
    try {
      await withClient(projectRoot, async (client) => {
        const { tools } = await client.listTools();
        expect(tools.map((tool) => tool.name)).toEqual([
          "devdiff_status",
          "devdiff_generate",
        ]);

        const status = await client.callTool({
          name: "devdiff_status",
          arguments: {},
        });
        expect(status.isError).not.toBe(true);
        expect(JSON.parse(readToolText(status)).records).toEqual([]);
      });
    } finally {
      await fs.rm(projectRoot, { recursive: true, force: true });
    }
  });

  it("analyzes staged changes and deduplicates repeat generation", async () => {
    const projectRoot = await gitProject();
    try {
      await fs.writeFile(
        path.join(projectRoot, "feature.ts"),
        "export const feature = true;\n",
        "utf8",
      );
      await git(projectRoot, "add", "feature.ts");

      await withClient(projectRoot, async (client) => {
        const firstResult = await client.callTool({
          name: "devdiff_generate",
          arguments: {},
        });
        expect(firstResult.isError).not.toBe(true);
        const first = JSON.parse(readToolText(firstResult));
        expect(first.analysis.recordsAnalyzed).toBe(1);
        expect(first.persistence.added).toBe(1);
        expect(first.changelog.entries).toHaveLength(1);

        const secondResult = await client.callTool({
          name: "devdiff_generate",
          arguments: {},
        });
        expect(secondResult.isError).not.toBe(true);
        const second = JSON.parse(readToolText(secondResult));
        expect(second.persistence.duplicates).toBe(1);
        expect(second.persistence.conflicts).toBe(0);
      });
    } finally {
      await fs.rm(projectRoot, { recursive: true, force: true });
    }
  });

  it("analyzes revision ranges and working-tree changes", async () => {
    const projectRoot = await gitProject();
    try {
      await fs.writeFile(
        path.join(projectRoot, "feature.ts"),
        "export const feature = true;\n",
        "utf8",
      );
      await git(projectRoot, "add", "feature.ts");
      await git(projectRoot, "commit", "--quiet", "-m", "Add feature");

      await withClient(projectRoot, async (client) => {
        const rangeResult = await client.callTool({
          name: "devdiff_generate",
          arguments: { mode: "range", range: "HEAD~1..HEAD" },
        });
        expect(rangeResult.isError).not.toBe(true);
        expect(
          JSON.parse(readToolText(rangeResult)).analysis.recordsAnalyzed,
        ).toBe(1);

        await fs.writeFile(
          path.join(projectRoot, "base.txt"),
          "working change\n",
          "utf8",
        );
        const workingResult = await client.callTool({
          name: "devdiff_generate",
          arguments: { mode: "working" },
        });
        expect(workingResult.isError).not.toBe(true);
        expect(
          JSON.parse(readToolText(workingResult)).analysis.recordsAnalyzed,
        ).toBe(1);
      });
    } finally {
      await fs.rm(projectRoot, { recursive: true, force: true });
    }
  });

  it("reports invalid tool input as an MCP tool error", async () => {
    const projectRoot = await gitProject();
    try {
      await withClient(projectRoot, async (client) => {
        const result = await client.callTool({
          name: "devdiff_generate",
          arguments: { mode: "range" },
        });
        expect(result.isError).toBe(true);
        expect(readToolText(result)).toContain("range");
      });
    } finally {
      await fs.rm(projectRoot, { recursive: true, force: true });
    }
  });
});

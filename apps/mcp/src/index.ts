import {
  AnalysisPipelineResult,
  ChangeStateSnapshot,
  ChangelogEngineResult,
  createDevDiffCore,
  DevDiffCore,
  OperationContext,
} from "@eldrex/core";
import { GitSource } from "@eldrex/git-source";
import { TextChangeAnalyzer } from "@eldrex/analyzers";

export interface JsonRpcRequest {
  jsonrpc: "2.0";
  id?: string | number;
  method: string;
  params?: Record<string, unknown>;
}

export class McpServer {
  constructor(
    private readonly core: DevDiffCore,
    private readonly projectRoot: string,
  ) {}

  async handle(request: JsonRpcRequest): Promise<unknown> {
    const context: OperationContext = {
      projectRoot: this.projectRoot,
      requestId: `mcp-${Date.now()}`,
    };

    if (request.method === "initialize") {
      return {
        jsonrpc: "2.0",
        id: request.id,
        result: {
          protocolVersion: "2024-11-05",
          capabilities: { tools: {} },
          serverInfo: {
            name: "devdiff",
            version: "2.0.0-alpha.0",
          },
        },
      };
    }

    if (request.method === "tools/list") {
      return {
        jsonrpc: "2.0",
        id: request.id,
        result: {
          tools: [
            {
              name: "devdiff_status",
              description: "Show project change state",
              inputSchema: { type: "object" },
            },
            {
              name: "devdiff_generate",
              description: "Generate changelog entries",
              inputSchema: { type: "object" },
            },
          ],
        },
      };
    }

    if (request.method === "tools/call") {
      const name = request.params?.name;
      if (name === "devdiff_status") {
        const result = await this.core.execute<ChangeStateSnapshot>(
          "state.sync",
          {},
          context,
        );
        return this.toolResult(request.id, result);
      }

      if (name === "devdiff_generate") {
        const analysis = await this.core.execute<AnalysisPipelineResult>(
          "analysis.analyze",
          {
            source: { kind: "git", id: "git" },
            request: { mode: "staged" },
          },
          context,
        );
        if (!analysis.ok) {
          return this.toolResult(request.id, analysis);
        }
        const changelog = await this.core.execute<ChangelogEngineResult>(
          "changelog.generate",
          { records: analysis.value.records },
          context,
        );
        return this.toolResult(request.id, changelog);
      }

      return {
        jsonrpc: "2.0",
        id: request.id,
        error: {
          code: -32602,
          message: `Unknown tool: ${String(name)}`,
        },
      };
    }

    return {
      jsonrpc: "2.0",
      id: request.id,
      error: {
        code: -32601,
        message: `Unknown method: ${request.method}`,
      },
    };
  }

  private toolResult(id: string | number | undefined, result: unknown) {
    return {
      jsonrpc: "2.0",
      id,
      result: {
        content: [
          {
            type: "text",
            text: JSON.stringify(result, null, 2),
          },
        ],
      },
    };
  }
}

export function createMcpServer(projectRoot: string): McpServer {
  return new McpServer(
    createDevDiffCore({
      source: new GitSource(),
      analyzers: [new TextChangeAnalyzer()],
    }),
    projectRoot,
  );
}

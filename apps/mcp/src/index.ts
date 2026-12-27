import { randomUUID } from "node:crypto";
import {
  AnalysisPipelineResult,
  ChangeStateMergeResult,
  ChangeStateSnapshot,
  ChangelogEngineResult,
  createDevDiffCore,
  OperationContext,
} from "@eldrex/core";
import { TextChangeAnalyzer } from "@eldrex/analyzers";
import { GitSource } from "@eldrex/git-source";
import { McpServer } from "@modelcontextprotocol/server";
import * as z from "zod/v4";

function textResult(value: unknown) {
  return {
    content: [{ type: "text" as const, text: JSON.stringify(value, null, 2) }],
  };
}

function errorResult(message: string, fix?: string) {
  return {
    content: [
      {
        type: "text" as const,
        text: [message, fix].filter(Boolean).join("\n"),
      },
    ],
    isError: true,
  };
}

export function createMcpServer(projectRoot: string): McpServer {
  const core = createDevDiffCore({
    source: new GitSource(),
    analyzers: [new TextChangeAnalyzer()],
  });

  const server = new McpServer({
    name: "devdiff",
    version: "2.0.0-alpha.0",
  });

  server.registerTool(
    "devdiff_status",
    {
      title: "DevDiff project status",
      description:
        "Load and validate the project's local change history and report its status.",
      inputSchema: z.object({}),
    },
    async () => {
      const result = await core.execute<ChangeStateSnapshot>(
        "state.sync",
        {},
        operationContext(),
      );

      return result.ok
        ? textResult(result.value)
        : errorResult(result.error.message, result.error.fix);
    },
  );

  server.registerTool(
    "devdiff_generate",
    {
      title: "Analyze changes and preview changelog",
      description:
        "Analyze Git changes, save records to local DevDiff state, and return a changelog preview. Does not write a changelog file.",
      inputSchema: z
        .object({
          mode: z.enum(["staged", "working", "range"]).default("staged"),
          range: z.string().min(1).optional(),
        })
        .refine(
          (input) => input.mode !== "range" || input.range !== undefined,
          {
            message: "A Git range is required when mode is 'range'.",
            path: ["range"],
          },
        ),
    },
    async ({ mode, range }) => {
      const context = operationContext();
      const analysis = await core.execute<AnalysisPipelineResult>(
        "analysis.analyze",
        {
          source: { kind: "git", id: "git" },
          request: { mode, range },
        },
        context,
      );
      if (!analysis.ok) {
        return errorResult(analysis.error.message, analysis.error.fix);
      }

      let persistence: ChangeStateMergeResult | null = null;
      let snapshot: ChangeStateSnapshot | null = null;
      let records = analysis.value.records;

      if (records.length > 0) {
        const merge = await core.execute<ChangeStateMergeResult>(
          "state.merge",
          { records },
          context,
        );
        if (!merge.ok) {
          return errorResult(merge.error.message, merge.error.fix);
        }
        persistence = merge.value;
        if (persistence.conflicts > 0 || persistence.invalid > 0) {
          return errorResult(
            "Could not save all analyzed changes to project state.",
            persistence.warnings.join("\n"),
          );
        }

        const rebuild = await core.execute<ChangeStateSnapshot>(
          "state.rebuild",
          {},
          context,
        );
        if (!rebuild.ok) {
          return errorResult(rebuild.error.message, rebuild.error.fix);
        }
        snapshot = rebuild.value;

        const analyzedIds = new Set(records.map((record) => record.id));
        const activeIds = new Set(snapshot.activeRecordIds);
        records = snapshot.records.filter(
          (record) => analyzedIds.has(record.id) && activeIds.has(record.id),
        );
      }

      const changelog = await core.execute<ChangelogEngineResult>(
        "changelog.generate",
        { records },
        context,
      );
      if (!changelog.ok) {
        return errorResult(changelog.error.message, changelog.error.fix);
      }

      return textResult({
        analysis: {
          recordsAnalyzed: analysis.value.records.length,
          warnings: analysis.value.warnings,
          diagnostics: analysis.value.diagnostics,
          cacheHits: analysis.value.cacheHits,
        },
        persistence,
        state: snapshot
          ? {
              records: snapshot.records.length,
              activeRecords: snapshot.activeRecordIds.length,
              invalidRecords: snapshot.invalidRecords.length,
              warnings: snapshot.warnings,
            }
          : null,
        changelog: changelog.value,
      });
    },
  );

  function operationContext(): OperationContext {
    return {
      projectRoot,
      requestId: `mcp-${randomUUID()}`,
    };
  }

  return server;
}

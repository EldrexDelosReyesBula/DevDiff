import * as fs from "node:fs/promises";
import * as path from "node:path";
import { z } from "zod";
import { changeRecordSchema, sourceReferenceSchema } from "../contracts/change";
import { DevDiffError } from "../errors/devdiff-error";
import { AnalysisAnalyzer, AnalysisSource } from "../analysis/contracts";
import { AnalysisPipeline } from "../analysis/pipeline";
import { DeterministicAnalyzer } from "../analysis/deterministic-analyzer";
import { changelogEngineResultSchema } from "../changelog/contracts";
import { ChangelogEngine } from "../changelog/engine";
import {
  changeStateMergeResultSchema,
  changeStateSnapshotSchema,
  ChangeStateStore,
} from "../state/change-state-store";
import { SharedStateManager } from "../state/shared-state";
import { DevDiffCore } from "./devdiff-core";

export interface DevDiffCoreOptions {
  source?: AnalysisSource;
  analyzers?: AnalysisAnalyzer[];
}

const projectInitResultSchema = z.object({
  initialized: z.boolean(),
  projectRoot: z.string().min(1),
  sharingEnabled: z.boolean(),
});

const projectDoctorResultSchema = z.object({
  ok: z.boolean(),
  checks: z.array(
    z.object({
      name: z.string().min(1),
      ok: z.boolean(),
      message: z.string().min(1),
    }),
  ),
});

const projectConfigSchema = z.object({
  schemaVersion: z.literal(1),
  sharing: z.object({
    enabled: z.boolean(),
  }),
});

const analysisResultSchema = z.object({
  records: z.array(changeRecordSchema),
  warnings: z.array(z.string()),
  diagnostics: z.array(z.string()),
  cacheHits: z.number().int().nonnegative(),
});

export function createDevDiffCore(
  options: DevDiffCoreOptions = {},
): DevDiffCore {
  const core = new DevDiffCore();

  core.register({
    name: "project.init",
    inputSchema: z.object({
      sharingEnabled: z.boolean().default(false),
    }),
    outputSchema: projectInitResultSchema,
    handler: async (input, context) => {
      const devdiffPath = path.join(context.projectRoot, ".devdiff");
      await fs.mkdir(path.join(devdiffPath, "history"), {
        recursive: true,
      });
      await fs.writeFile(
        path.join(devdiffPath, "config.json"),
        `${JSON.stringify(
          {
            schemaVersion: 1,
            sharing: {
              enabled: input.sharingEnabled,
            },
          },
          null,
          2,
        )}\n`,
        "utf8",
      );

      return {
        initialized: true,
        projectRoot: context.projectRoot,
        sharingEnabled: input.sharingEnabled,
      };
    },
  });

  core.register({
    name: "project.doctor",
    inputSchema: z.object({}),
    outputSchema: projectDoctorResultSchema,
    handler: async (_input, context) => {
      const devdiffPath = path.join(context.projectRoot, ".devdiff");
      const checks: Array<{
        name: string;
        ok: boolean;
        message: string;
      }> = [];

      try {
        await fs.access(devdiffPath);
        checks.push({
          name: "project_state",
          ok: true,
          message: ".devdiff exists.",
        });
      } catch {
        checks.push({
          name: "project_state",
          ok: false,
          message: "Run devdiff init.",
        });
      }

      try {
        await fs.access(path.join(devdiffPath, "history", "changes.jsonl"));
        checks.push({
          name: "change_history",
          ok: true,
          message: "Change history exists.",
        });
      } catch {
        checks.push({
          name: "change_history",
          ok: true,
          message: "Change history is empty.",
        });
      }

      return {
        ok: checks.every((check) => check.ok),
        checks,
      };
    },
  });

  core.register({
    name: "project.config",
    inputSchema: z.object({}),
    outputSchema: projectConfigSchema,
    handler: async (_input, context) => {
      const configPath = path.join(
        context.projectRoot,
        ".devdiff",
        "config.json",
      );
      let contents: string;

      try {
        contents = await fs.readFile(configPath, "utf8");
      } catch (error) {
        throw new DevDiffError({
          code: "state_invalid",
          message: `Could not read project configuration: ${configPath}`,
          fix: "Run devdiff init to create .devdiff/config.json, or restore the file.",
          cause: error,
        });
      }

      let parsed: unknown;
      try {
        parsed = JSON.parse(contents);
      } catch (error) {
        throw new DevDiffError({
          code: "state_invalid",
          message: "Project configuration is not valid JSON.",
          fix: "Correct .devdiff/config.json, or run devdiff init to recreate it.",
          cause: error,
        });
      }

      const validation = projectConfigSchema.safeParse(parsed);
      if (!validation.success) {
        throw new DevDiffError({
          code: "state_invalid",
          message: "Project configuration is invalid.",
          fix: "Correct .devdiff/config.json, or run devdiff init to recreate it.",
          details: validation.error.flatten(),
        });
      }

      return validation.data;
    },
  });

  core.register({
    name: "state.rebuild",
    inputSchema: z.object({}),
    outputSchema: changeStateSnapshotSchema,
    handler: async (_input, context) => {
      return new ChangeStateStore(context.projectRoot).rebuild();
    },
  });

  core.register({
    name: "state.sync",
    inputSchema: z.object({}),
    outputSchema: changeStateSnapshotSchema,
    handler: async (_input, context) => {
      return new SharedStateManager(context.projectRoot).restore();
    },
  });

  core.register({
    name: "state.merge",
    inputSchema: z.object({
      records: z.array(changeRecordSchema),
    }),
    outputSchema: changeStateMergeResultSchema,
    handler: async (input, context) => {
      return new ChangeStateStore(context.projectRoot).merge(input.records);
    },
  });

  core.register({
    name: "changelog.generate",
    inputSchema: z.object({
      records: z.array(changeRecordSchema),
    }),
    outputSchema: changelogEngineResultSchema,
    handler: async (input) => {
      return new ChangelogEngine().generate(input.records);
    },
  });

  if (options.source) {
    const pipeline = new AnalysisPipeline(options.source, {
      analyzers: options.analyzers ?? [new DeterministicAnalyzer()],
    });

    core.register({
      name: "analysis.analyze",
      inputSchema: z.object({
        source: sourceReferenceSchema,
        request: z.unknown(),
      }),
      outputSchema: analysisResultSchema,
      handler: async (input, context) => {
        return pipeline.analyze(
          {
            source: input.source,
            request: input.request,
          },
          context,
        );
      },
    });
  }

  return core;
}

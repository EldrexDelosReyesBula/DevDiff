import * as crypto from "node:crypto";
import { Command } from "commander";
import {
  AnalysisPipelineResult,
  ChangeRecord,
  ChangeStateMergeResult,
  ChangeStateSnapshot,
  ChangelogEngineResult,
  DevDiffCore,
  DevDiffError,
  OperationContext,
} from "@eldrex/core";
import { JsonSource } from "./json-source";
import { renderChangelog, renderStatus } from "./render";

export interface CliOptions {
  projectRoot?: string;
  output?: (message: string) => void;
}

function context(projectRoot: string): OperationContext {
  return {
    projectRoot,
    requestId: crypto.randomUUID(),
  };
}

function outputJson(output: (message: string) => void, value: unknown): void {
  output(JSON.stringify(value, null, 2));
}

export function createCli(
  core: DevDiffCore,
  options: CliOptions = {},
): Command {
  const projectRoot = options.projectRoot ?? process.cwd();
  const output = options.output ?? console.log;
  const program = new Command();

  program
    .name("devdiff")
    .description("DevDiff change intelligence")
    .option("--json", "Output JSON")
    .configureHelp({
      sortSubcommands: true,
      sortOptions: true,
    });

  function jsonRequested(command: Command): boolean {
    return command.optsWithGlobals().json === true;
  }

  async function execute<T>(
    operationCore: DevDiffCore,
    name: string,
    input: unknown,
    command: Command,
  ): Promise<T | null> {
    const result = await operationCore.execute<T>(
      name,
      input,
      context(projectRoot),
    );
    if (result.ok) {
      return result.value;
    }

    if (jsonRequested(command)) {
      outputJson(output, { error: result.error });
    } else {
      output(
        `${result.error.message}${result.error.fix ? `\n${result.error.fix}` : ""}`,
      );
    }
    process.exitCode = 1;
    return null;
  }

  async function readJsonRecords(
    inputPath: string,
    command: Command,
  ): Promise<ChangeRecord[] | null> {
    try {
      return await new JsonSource().read(
        {
          source: { kind: "manual", id: "json-file" },
          request: inputPath,
        },
        context(projectRoot),
      );
    } catch (error) {
      if (error instanceof DevDiffError) {
        if (jsonRequested(command)) {
          outputJson(output, { error: error.toJSON() });
        } else {
          output(`${error.message}${error.fix ? `\n${error.fix}` : ""}`);
        }
      } else {
        const message =
          error instanceof Error
            ? error.message
            : "Could not read change records.";
        if (jsonRequested(command)) {
          outputJson(output, { error: { code: "internal", message } });
        } else {
          output(message);
        }
      }
      process.exitCode = 1;
      return null;
    }
  }

  program
    .command("init")
    .description("Initialize local DevDiff project state")
    .option("--sharing", "Allow sharing through .devdiff")
    .action(async (commandOptions, command) => {
      const value = await execute<{ initialized: boolean }>(
        core,
        "project.init",
        { sharingEnabled: commandOptions.sharing === true },
        command,
      );
      if (value) {
        jsonRequested(command)
          ? outputJson(output, value)
          : output("DevDiff project state initialized.");
      }
    });

  program
    .command("status")
    .description("Show project change state")
    .action(async (_options, command) => {
      const value = await execute<ChangeStateSnapshot>(
        core,
        "state.sync",
        {},
        command,
      );
      if (value) {
        jsonRequested(command)
          ? outputJson(output, value)
          : output(renderStatus(value));
      }
    });

  program
    .command("sync")
    .description("Restore and validate shared project state")
    .action(async (_options, command) => {
      const value = await execute<ChangeStateSnapshot>(
        core,
        "state.rebuild",
        {},
        command,
      );
      if (value) {
        jsonRequested(command)
          ? outputJson(output, value)
          : output(`State restored. ${value.records.length} record(s) loaded.`);
      }
    });

  program
    .command("doctor")
    .description("Check project state")
    .action(async (_options, command) => {
      const value = await execute<{
        ok: boolean;
        checks: Array<{ name: string; ok: boolean; message: string }>;
      }>(core, "project.doctor", {}, command);
      if (value) {
        jsonRequested(command)
          ? outputJson(output, value)
          : output(
              value.checks
                .map((check) => `${check.ok ? "OK" : "FAIL"} ${check.message}`)
                .join("\n"),
            );
      }
    });

  program
    .command("analyze")
    .description("Analyze current Git changes")
    .option("--working", "Analyze the working tree")
    .option("--range <range>", "Analyze a Git range")
    .action(async (commandOptions, command) => {
      const request = commandOptions.working
        ? { mode: "working" }
        : commandOptions.range
          ? { mode: "range", range: commandOptions.range }
          : { mode: "staged" };
      const value = await execute(
        core,
        "analysis.analyze",
        {
          source: { kind: "git", id: "git" },
          request,
        },
        command,
      );
      if (value) {
        jsonRequested(command)
          ? outputJson(output, value)
          : output(JSON.stringify(value, null, 2));
      }
    });

  program
    .command("generate")
    .description("Generate changelog entries from Git changes or JSON records")
    .option("-i, --input <file>", "Read change records from a JSON file")
    .option("--working", "Analyze the working tree instead of staged changes")
    .option("--range <range>", "Analyze a Git range")
    .action(async (commandOptions, command) => {
      if (
        commandOptions.input &&
        (commandOptions.working || commandOptions.range)
      ) {
        output("Choose either --input or a Git analysis option, not both.");
        process.exitCode = 1;
        return;
      }

      let analysis: AnalysisPipelineResult | null = null;
      let persistence: ChangeStateMergeResult | null = null;
      let snapshot: ChangeStateSnapshot | null = null;
      let records: ChangeRecord[];

      if (commandOptions.input) {
        const parsed = await readJsonRecords(commandOptions.input, command);
        if (!parsed) {
          return;
        }
        records = parsed;
      } else {
        if (commandOptions.working && commandOptions.range) {
          output("Choose either --working or --range, not both.");
          process.exitCode = 1;
          return;
        }

        const request = commandOptions.working
          ? { mode: "working" }
          : commandOptions.range
            ? { mode: "range", range: commandOptions.range }
            : { mode: "staged" };
        analysis = await execute<AnalysisPipelineResult>(
          core,
          "analysis.analyze",
          {
            source: { kind: "git", id: "git" },
            request,
          },
          command,
        );
        if (!analysis) {
          return;
        }

        records = analysis.records;
        if (records.length > 0) {
          persistence = await execute<ChangeStateMergeResult>(
            core,
            "state.merge",
            { records },
            command,
          );
          if (!persistence) {
            return;
          }
          if (persistence.conflicts > 0 || persistence.invalid > 0) {
            const message =
              "Could not save all analyzed changes to project state.";
            if (jsonRequested(command)) {
              outputJson(output, { error: { message, persistence } });
            } else {
              output(`${message}\n${persistence.warnings.join("\n")}`);
            }
            process.exitCode = 1;
            return;
          }

          snapshot = await execute<ChangeStateSnapshot>(
            core,
            "state.rebuild",
            {},
            command,
          );
          if (!snapshot) {
            return;
          }

          const analyzedIds = new Set(records.map((record) => record.id));
          const activeIds = new Set(snapshot.activeRecordIds);
          records = snapshot.records.filter(
            (record) => analyzedIds.has(record.id) && activeIds.has(record.id),
          );
        }
      }

      const value = await execute<ChangelogEngineResult>(
        core,
        "changelog.generate",
        { records },
        command,
      );
      if (value) {
        if (jsonRequested(command)) {
          if (!analysis) {
            outputJson(output, value);
            return;
          }
          outputJson(output, {
            analysis: {
              recordsAnalyzed: analysis.records.length,
              warnings: analysis.warnings,
              diagnostics: analysis.diagnostics,
              cacheHits: analysis.cacheHits,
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
            changelog: value,
          });
          return;
        }

        output(renderChangelog(value.entries));
        output("");
        output(`Version bump: ${value.versionBump} (${value.versionReason})`);
        if (persistence) {
          output(
            `State: ${persistence.added} record(s) added, ${persistence.duplicates} duplicate(s).`,
          );
        }
        const notices = [
          ...(analysis?.warnings ?? []).map((notice) => `Warning: ${notice}`),
          ...(analysis?.diagnostics ?? []).map(
            (notice) => `Diagnostic: ${notice}`,
          ),
          ...(snapshot?.warnings ?? []).map((notice) => `Warning: ${notice}`),
          ...(snapshot?.invalidRecords ?? []).map(
            (record) =>
              `Invalid history record at line ${record.line}: ${record.reason}`,
          ),
        ];
        for (const notice of notices) {
          output(notice);
        }
      }
    });

  program
    .command("preview")
    .description("Preview the upcoming changelog")
    .requiredOption("-i, --input <file>", "JSON change record file")
    .action(async (commandOptions, command) => {
      const records = await readJsonRecords(commandOptions.input, command);
      if (!records) {
        return;
      }
      const value = await execute<ChangelogEngineResult>(
        core,
        "changelog.generate",
        { records },
        command,
      );
      if (value) {
        output(
          jsonRequested(command)
            ? JSON.stringify(value, null, 2)
            : renderChangelog(value.entries),
        );
      }
    });

  program
    .command("release")
    .description("Prepare a release draft")
    .requiredOption("-i, --input <file>", "JSON change record file")
    .action(async (commandOptions, command) => {
      const records = await readJsonRecords(commandOptions.input, command);
      if (!records) {
        return;
      }
      const value = await execute<ChangelogEngineResult>(
        core,
        "changelog.generate",
        { records },
        command,
      );
      if (value) {
        output(
          jsonRequested(command)
            ? JSON.stringify(value, null, 2)
            : `${value.versionBump}: ${value.versionReason}`,
        );
      }
    });

  program
    .command("config")
    .description("Show project configuration")
    .action(async (_options, command) => {
      const value = await execute<{
        schemaVersion: number;
        sharing: { enabled: boolean };
      }>(core, "project.config", {}, command);
      if (value) {
        outputJson(output, value);
      }
    });

  return program;
}

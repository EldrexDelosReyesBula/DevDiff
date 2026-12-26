import * as crypto from "node:crypto";
import { Command } from "commander";
import {
  ChangeRecord,
  ChangeStateSnapshot,
  ChangelogEngineResult,
  DevDiffCore,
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
    .description("Generate changelog entries from a JSON file")
    .requiredOption("-i, --input <file>", "JSON change record file")
    .action(async (commandOptions, command) => {
      const source = new JsonSource();
      let records: ChangeRecord[];
      try {
        records = await source.read(
          {
            source: { kind: "manual", id: "json-file" },
            request: commandOptions.input,
          },
          context(projectRoot),
        );
      } catch (error) {
        output(
          error instanceof Error
            ? error.message
            : "Could not read change records.",
        );
        process.exitCode = 1;
        return;
      }

      const value = await execute<ChangelogEngineResult>(
        core,
        "changelog.generate",
        { records },
        command,
      );
      if (value) {
        jsonRequested(command)
          ? outputJson(output, value)
          : output(renderChangelog(value.entries));
      }
    });

  program
    .command("preview")
    .description("Preview the upcoming changelog")
    .requiredOption("-i, --input <file>", "JSON change record file")
    .action(async (commandOptions, command) => {
      const source = new JsonSource();
      const records = await source.read(
        {
          source: { kind: "manual", id: "json-file" },
          request: commandOptions.input,
        },
        context(projectRoot),
      );
      const value = await execute<ChangelogEngineResult>(
        core,
        "changelog.generate",
        { records },
        command,
      );
      if (value) {
        output(renderChangelog(value.entries));
      }
    });

  program
    .command("release")
    .description("Prepare a release draft")
    .requiredOption("-i, --input <file>", "JSON change record file")
    .action(async (commandOptions, command) => {
      const source = new JsonSource();
      const records = await source.read(
        {
          source: { kind: "manual", id: "json-file" },
          request: commandOptions.input,
        },
        context(projectRoot),
      );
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

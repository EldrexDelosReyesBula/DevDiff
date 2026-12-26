import * as crypto from "node:crypto";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import {
  AnalysisSource,
  AnalysisSourceInput,
  ChangeRecord,
  DevDiffError,
  OperationContext,
  Plugin,
  PluginCapability,
  PluginContext,
  PluginManifest,
} from "@eldrex/core";

const execFileAsync = promisify(execFile);

export interface GitRequest {
  mode?: "staged" | "working" | "range";
  range?: string;
}

export interface GitNameStatus {
  status: string;
  path: string;
  oldPath?: string;
}

export function parseGitNameStatus(output: string): GitNameStatus[] {
  return output
    .split(/\r?\n/)
    .filter(Boolean)
    .map((line) => {
      const parts = line.split("\t");
      const status = parts[0];
      if (status.startsWith("R") || status.startsWith("C")) {
        return {
          status,
          oldPath: parts[1],
          path: parts[2],
        };
      }

      return {
        status,
        path: parts[1],
      };
    });
}

function requestFor(input: AnalysisSourceInput): GitRequest {
  if (typeof input.request === "string") {
    return { mode: "range", range: input.request };
  }

  if (
    input.request &&
    typeof input.request === "object" &&
    "mode" in input.request
  ) {
    return input.request as GitRequest;
  }

  return { mode: "staged" };
}

export class GitSource implements AnalysisSource {
  readonly name = "git";

  async read(
    input: AnalysisSourceInput,
    context: OperationContext,
  ): Promise<ChangeRecord[]> {
    const request = requestFor(input);
    const args =
      request.mode === "working"
        ? ["diff", "--name-status"]
        : request.mode === "range"
          ? ["diff", "--name-status", request.range ?? "HEAD"]
          : ["diff", "--cached", "--name-status"];

    let output: string;
    try {
      const result = await execFileAsync("git", args, {
        cwd: context.projectRoot,
        encoding: "utf8",
      });
      output = result.stdout;
    } catch (error) {
      throw new DevDiffError({
        code: "operation_failed",
        message: "Could not read the Git change set.",
        retryable: true,
        fix: "Check that Git is installed and the project is a repository.",
        cause: error,
      });
    }

    const changes = parseGitNameStatus(output);
    const records: ChangeRecord[] = [];

    for (const change of changes) {
      const diffArgs =
        request.mode === "working"
          ? ["diff", "--", change.path]
          : request.mode === "range"
            ? ["diff", request.range ?? "HEAD", "--", change.path]
            : ["diff", "--cached", "--", change.path];
      let diff: string;

      try {
        const result = await execFileAsync("git", diffArgs, {
          cwd: context.projectRoot,
          encoding: "utf8",
        });
        diff = result.stdout;
      } catch (error) {
        throw new DevDiffError({
          code: "operation_failed",
          message: `Could not read the Git diff for ${change.path}.`,
          retryable: true,
          fix: "Check the repository and try again.",
          cause: error,
        });
      }

      const contentHash = `sha256:${crypto
        .createHash("sha256")
        .update(diff)
        .digest("hex")}`;
      const status = change.status[0];
      const kind =
        status === "A" ? "feature" : status === "D" ? "removed" : "other";

      records.push({
        schemaVersion: 1,
        id: `git:${contentHash}:${change.path}`,
        source: {
          kind: "git",
          id: "git",
        },
        timestamp: new Date().toISOString(),
        contentHash,
        lifecycle: "captured",
        evidence: [
          {
            kind: "metadata",
            source: "git",
            contentHash,
            observedAt: new Date().toISOString(),
            data: {
              path: change.path,
              oldPath: change.oldPath,
              status: change.status,
            },
          },
        ],
        relationships: {
          related: [],
          reverts: [],
          supersedes: [],
        },
        classification: {
          kind,
          significance: status === "D" ? "medium" : "low",
        },
        summary: `${status === "A" ? "Added" : status === "D" ? "Removed" : "Changed"} ${change.path}`,
        metadata: {
          changeKind: kind,
          changeSignificance: status === "D" ? "medium" : "low",
        },
      });
    }

    return records;
  }
}

export class GitSourcePlugin implements Plugin, AnalysisSource {
  readonly name = "git";
  readonly manifest: PluginManifest = {
    schemaVersion: 1,
    id: "devdiff.git",
    name: "Git source",
    version: "2.0.0",
    trustTier: "built-in",
    runtime: "in-process",
    capabilities: ["diff.read", "workspace.read"],
    permissions: {},
  };

  private readonly source = new GitSource();

  async activate(_context: PluginContext): Promise<void> {}

  async read(
    input: AnalysisSourceInput,
    context: OperationContext,
  ): Promise<ChangeRecord[]> {
    return this.source.read(input, context);
  }

  async execute(
    capability: PluginCapability,
    input: unknown,
    context: PluginContext,
  ): Promise<unknown> {
    if (capability === "workspace.read") {
      return { projectRoot: context.projectRoot };
    }

    return this.source.read(input as AnalysisSourceInput, {
      projectRoot: context.projectRoot,
      requestId: context.requestId,
    });
  }

  async deactivate(): Promise<void> {}
}

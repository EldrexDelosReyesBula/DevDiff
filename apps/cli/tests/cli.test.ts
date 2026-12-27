import { describe, expect, it } from "vitest";
import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import {
  ChangeRecord,
  ChangeStateMergeResult,
  ChangelogEngineResult,
  createDevDiffCore,
} from "@eldrex/core";
import { TextChangeAnalyzer } from "@eldrex/analyzers";
import { GitSource } from "@eldrex/git-source";
import { createCli } from "../src/cli";
import { JsonSource } from "../src/json-source";

const execFileAsync = promisify(execFile);

interface GitGenerateOutput {
  analysis: {
    recordsAnalyzed: number;
    warnings: string[];
    diagnostics: string[];
    cacheHits: number;
  };
  persistence: ChangeStateMergeResult | null;
  state: {
    records: number;
    activeRecords: number;
    invalidRecords: number;
    warnings: string[];
  } | null;
  changelog: ChangelogEngineResult;
}

function change(): ChangeRecord {
  return {
    schemaVersion: 1,
    id: "change-001",
    source: {
      kind: "manual",
      id: "test",
    },
    timestamp: "2026-12-22T12:00:00.000Z",
    contentHash: "sha256:change-001",
    lifecycle: "analyzed",
    evidence: [
      {
        kind: "metadata",
        source: "test",
        contentHash: "sha256:evidence-001",
        observedAt: "2026-12-22T12:00:00.000Z",
        data: {},
      },
    ],
    relationships: {
      related: [],
      reverts: [],
      supersedes: [],
    },
    classification: {
      kind: "feature",
      significance: "medium",
    },
    summary: "Added workspace export",
    metadata: {},
  };
}

async function git(projectRoot: string, ...args: string[]): Promise<void> {
  await execFileAsync("git", args, {
    cwd: projectRoot,
    encoding: "utf8",
  });
}

async function gitProject(): Promise<string> {
  const projectRoot = await fs.mkdtemp(
    path.join(os.tmpdir(), "devdiff-git-cli-"),
  );
  await git(projectRoot, "init", "--quiet");
  await git(projectRoot, "config", "user.name", "DevDiff Test");
  await git(projectRoot, "config", "user.email", "devdiff-test@example.com");
  await fs.writeFile(path.join(projectRoot, "base.txt"), "base\n", "utf8");
  await git(projectRoot, "add", "base.txt");
  await git(projectRoot, "commit", "--quiet", "-m", "Initial commit");
  return projectRoot;
}

function gitCore() {
  return createDevDiffCore({
    source: new GitSource(),
    analyzers: [new TextChangeAnalyzer()],
  });
}

async function generateGitChanges(
  projectRoot: string,
  args: string[],
): Promise<GitGenerateOutput> {
  const lines: string[] = [];
  await createCli(gitCore(), {
    projectRoot,
    output: (message) => lines.push(message),
  }).parseAsync(["node", "devdiff", "generate", ...args, "--json"]);
  return JSON.parse(lines[0]);
}

describe("DevDiff CLI", () => {
  it("initializes project state", async () => {
    const projectRoot = await fs.mkdtemp(
      path.join(os.tmpdir(), "devdiff-cli-"),
    );
    const lines: string[] = [];
    try {
      const core = createDevDiffCore({ source: new JsonSource() });
      const cli = createCli(core, {
        projectRoot,
        output: (message) => lines.push(message),
      });

      await cli.parseAsync(["node", "devdiff", "init", "--json"]);

      expect(JSON.parse(lines[0]).initialized).toBe(true);
      await expect(
        fs.access(path.join(projectRoot, ".devdiff", "config.json")),
      ).resolves.toBeUndefined();
    } finally {
      await fs.rm(projectRoot, { recursive: true, force: true });
    }
  });

  it("generates changelog entries from a JSON file", async () => {
    const projectRoot = await fs.mkdtemp(
      path.join(os.tmpdir(), "devdiff-cli-"),
    );
    const inputPath = path.join(projectRoot, "changes.json");
    const lines: string[] = [];
    try {
      await fs.writeFile(inputPath, JSON.stringify([change()]), "utf8");
      const core = createDevDiffCore({ source: new JsonSource() });
      const cli = createCli(core, {
        projectRoot,
        output: (message) => lines.push(message),
      });

      await cli.parseAsync([
        "node",
        "devdiff",
        "generate",
        "--input",
        inputPath,
        "--json",
      ]);

      const value = JSON.parse(lines[0]);
      expect(value.entries[0].category).toBe("Added");
      expect(value.versionBump).toBe("minor");
    } finally {
      await fs.rm(projectRoot, { recursive: true, force: true });
    }
  });

  it("generates staged Git changes and saves them to project state", async () => {
    const projectRoot = await gitProject();
    const lines: string[] = [];
    try {
      await fs.writeFile(
        path.join(projectRoot, "feature.ts"),
        "export const feature = true;\n",
        "utf8",
      );
      await git(projectRoot, "add", "feature.ts");

      const core = gitCore();
      const cli = () =>
        createCli(core, {
          projectRoot,
          output: (message) => lines.push(message),
        });
      await cli().parseAsync(["node", "devdiff", "generate", "--json"]);

      const first = JSON.parse(lines[0]);
      expect(first.analysis.recordsAnalyzed).toBe(1);
      expect(first.persistence.added).toBe(1);
      expect(first.changelog.entries[0].title).toContain("feature.ts");
      expect(first.state.activeRecords).toBe(1);

      await cli().parseAsync(["node", "devdiff", "generate", "--json"]);
      const second = JSON.parse(lines[1]);
      expect(second.persistence.duplicates).toBe(1);
      expect(second.persistence.conflicts).toBe(0);

      const history = await fs.readFile(
        path.join(projectRoot, ".devdiff", "history", "changes.jsonl"),
        "utf8",
      );
      expect(history.trim().split(/\r?\n/)).toHaveLength(1);
    } finally {
      await fs.rm(projectRoot, { recursive: true, force: true });
    }
  });

  it("generates working-tree changes", async () => {
    const projectRoot = await gitProject();
    try {
      await fs.writeFile(path.join(projectRoot, "base.txt"), "working\n");

      const result = await generateGitChanges(projectRoot, ["--working"]);

      expect(result.analysis.recordsAnalyzed).toBe(1);
      expect(result.changelog.entries).toHaveLength(1);
    } finally {
      await fs.rm(projectRoot, { recursive: true, force: true });
    }
  });

  it("generates changes from a Git range", async () => {
    const projectRoot = await gitProject();
    try {
      await fs.writeFile(path.join(projectRoot, "base.txt"), "range\n");
      await git(projectRoot, "add", "base.txt");
      await git(projectRoot, "commit", "--quiet", "-m", "Range change");

      const result = await generateGitChanges(projectRoot, [
        "--range",
        "HEAD~1..HEAD",
      ]);

      expect(result.analysis.recordsAnalyzed).toBe(1);
      expect(result.changelog.entries).toHaveLength(1);
      expect(result.persistence?.added).toBe(1);
    } finally {
      await fs.rm(projectRoot, { recursive: true, force: true });
    }
  });

  it("reads project configuration without running doctor first", async () => {
    const projectRoot = await fs.mkdtemp(
      path.join(os.tmpdir(), "devdiff-cli-"),
    );
    const lines: string[] = [];
    try {
      const core = createDevDiffCore();
      const cli = () =>
        createCli(core, {
          projectRoot,
          output: (message) => lines.push(message),
        });

      await cli().parseAsync(["node", "devdiff", "init", "--json"]);
      await cli().parseAsync(["node", "devdiff", "config"]);

      expect(JSON.parse(lines[1])).toEqual({
        schemaVersion: 1,
        sharing: { enabled: false },
      });
    } finally {
      await fs.rm(projectRoot, { recursive: true, force: true });
    }
  });

  it("prints a human-readable changelog and version suggestion", async () => {
    const projectRoot = await fs.mkdtemp(
      path.join(os.tmpdir(), "devdiff-cli-"),
    );
    const inputPath = path.join(projectRoot, "changes.json");
    const lines: string[] = [];
    try {
      await fs.writeFile(inputPath, JSON.stringify([change()]), "utf8");
      const cli = createCli(createDevDiffCore(), {
        projectRoot,
        output: (message) => lines.push(message),
      });

      await cli.parseAsync([
        "node",
        "devdiff",
        "generate",
        "--input",
        inputPath,
      ]);

      expect(lines).toEqual([
        "# Changelog\n\n### Added\n\n- Added workspace export",
        "",
        "Version bump: minor (A feature change was recorded.)",
      ]);
    } finally {
      await fs.rm(projectRoot, { recursive: true, force: true });
    }
  });

  it("previews JSON records as JSON when requested", async () => {
    const projectRoot = await fs.mkdtemp(
      path.join(os.tmpdir(), "devdiff-cli-"),
    );
    const inputPath = path.join(projectRoot, "changes.json");
    const lines: string[] = [];
    try {
      await fs.writeFile(inputPath, JSON.stringify([change()]), "utf8");
      const cli = createCli(createDevDiffCore(), {
        projectRoot,
        output: (message) => lines.push(message),
      });

      await cli.parseAsync([
        "node",
        "devdiff",
        "preview",
        "--input",
        inputPath,
        "--json",
      ]);

      const value = JSON.parse(lines[0]);
      expect(value.entries[0].title).toBe("Added workspace export");
      expect(value.versionBump).toBe("minor");
    } finally {
      await fs.rm(projectRoot, { recursive: true, force: true });
    }
  });

  it("reports unreadable JSON input without throwing", async () => {
    const projectRoot = await fs.mkdtemp(
      path.join(os.tmpdir(), "devdiff-cli-"),
    );
    const lines: string[] = [];
    try {
      const cli = createCli(createDevDiffCore(), {
        projectRoot,
        output: (message) => lines.push(message),
      });

      await cli.parseAsync([
        "node",
        "devdiff",
        "generate",
        "--input",
        path.join(projectRoot, "missing.json"),
        "--json",
      ]);

      const value = JSON.parse(lines[0]);
      expect(value.error.code).toBe("operation_failed");
      expect(process.exitCode).toBe(1);
    } finally {
      process.exitCode = 0;
      await fs.rm(projectRoot, { recursive: true, force: true });
    }
  });
});

import { describe, expect, it } from "vitest";
import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { createDevDiffCore, ChangeRecord } from "@eldrex/core";
import { createCli } from "../src/cli";
import { JsonSource } from "../src/json-source";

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
});

import { describe, expect, it } from "vitest";
import { ChangelogEngineResult } from "@eldrex/core";
import { JsonOutputPlugin, MarkdownOutputPlugin } from "../src";

const result: ChangelogEngineResult = {
  entries: [
    {
      schemaVersion: 1,
      id: "changelog:change-001",
      category: "Added",
      title: "Added workspace export",
      changeIds: ["change-001"],
      evidence: [
        {
          changeId: "change-001",
          contentHash: "sha256:evidence",
        },
      ],
      lifecycle: "drafted",
      metadata: {},
    },
  ],
  versionBump: "minor",
  versionReason: "A feature change was recorded.",
  warnings: [],
  diagnostics: [],
};

const context = {
  projectRoot: "C:\\project",
  requestId: "request-001",
};

describe("output plugins", () => {
  it("renders Markdown changelog entries", async () => {
    const plugin = new MarkdownOutputPlugin();
    await expect(
      plugin.execute("output.export", result, context),
    ).resolves.toContain("### Added");
  });

  it("renders JSON output", async () => {
    const plugin = new JsonOutputPlugin();
    await expect(
      plugin.execute("output.export", result, context),
    ).resolves.toContain('"versionBump": "minor"');
  });
});

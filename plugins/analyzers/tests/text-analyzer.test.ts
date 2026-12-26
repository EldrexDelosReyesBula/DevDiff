import { describe, expect, it } from "vitest";
import { ChangeRecord } from "@eldrex/core";
import { TextChangeAnalyzer } from "../src";

function record(status: string): ChangeRecord {
  return {
    schemaVersion: 1,
    id: "change-001",
    source: { kind: "git", id: "git" },
    timestamp: "2026-12-22T12:00:00.000Z",
    contentHash: "sha256:change-001",
    lifecycle: "captured",
    evidence: [
      {
        kind: "metadata",
        source: "git",
        contentHash: "sha256:evidence",
        observedAt: "2026-12-22T12:00:00.000Z",
        data: { status },
      },
    ],
    relationships: {
      related: [],
      reverts: [],
      supersedes: [],
    },
    metadata: {},
  };
}

describe("TextChangeAnalyzer", () => {
  it("classifies added and deleted files", async () => {
    const analyzer = new TextChangeAnalyzer();

    await expect(
      analyzer.analyze(record("A"), {
        projectRoot: "C:\\project",
        requestId: "request-001",
      }),
    ).resolves.toEqual({
      classification: {
        kind: "feature",
        significance: "low",
      },
    });

    await expect(
      analyzer.analyze(record("D"), {
        projectRoot: "C:\\project",
        requestId: "request-001",
      }),
    ).resolves.toEqual({
      classification: {
        kind: "removed",
        significance: "medium",
      },
    });
  });
});

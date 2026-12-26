import { describe, expect, it, vi } from "vitest";
import { ChangeRecord } from "../src/contracts/change";
import { AnalysisPipeline } from "../src/analysis/pipeline";
import { AnalysisAnalyzer, AnalysisSource } from "../src/analysis/contracts";
import { DeterministicAnalyzer } from "../src/analysis/deterministic-analyzer";

const context = {
  projectRoot: "C:\\project",
  requestId: "request-001",
};

function change(id: string): ChangeRecord {
  return {
    schemaVersion: 1,
    id,
    source: {
      kind: "git",
      id: "commit-001",
    },
    timestamp: "2026-12-22T12:00:00.000Z",
    contentHash: `sha256:${id}`,
    lifecycle: "captured",
    evidence: [],
    relationships: {
      related: [],
      reverts: [],
      supersedes: [],
    },
    metadata: {
      changeKind: "fix",
      changeSignificance: "medium",
    },
  };
}

class TestSource implements AnalysisSource {
  readonly name = "test";

  constructor(private readonly records: ChangeRecord[]) {}

  async read(): Promise<ChangeRecord[]> {
    return this.records;
  }
}

describe("AnalysisPipeline", () => {
  it("uses deterministic fallback without an AI provider", async () => {
    const pipeline = new AnalysisPipeline(
      new TestSource([change("change-001")]),
      {
        analyzers: [new DeterministicAnalyzer()],
      },
    );

    const result = await pipeline.analyze(
      {
        source: { kind: "git", id: "commit-001" },
        request: {},
      },
      context,
    );

    expect(result.records[0].classification).toEqual({
      kind: "fix",
      significance: "medium",
    });
  });

  it("uses cached analyzer results by content hash", async () => {
    const analyzer: AnalysisAnalyzer = {
      name: "test-analyzer",
      level: "structure",
      analyze: vi.fn(async () => ({
        summary: "Added workspace export",
      })),
    };
    const pipeline = new AnalysisPipeline(
      new TestSource([change("change-001")]),
      {
        analyzers: [analyzer],
      },
    );
    const input = {
      source: { kind: "git" as const, id: "commit-001" },
      request: {},
    };

    await pipeline.analyze(input, context);
    const second = await pipeline.analyze(input, context);

    expect(analyzer.analyze).toHaveBeenCalledOnce();
    expect(second.cacheHits).toBe(1);
  });

  it("preserves records when an analyzer fails", async () => {
    const analyzer: AnalysisAnalyzer = {
      name: "broken-analyzer",
      level: "context",
      analyze: async () => {
        throw new Error("Analyzer failed.");
      },
    };
    const pipeline = new AnalysisPipeline(
      new TestSource([change("change-001")]),
      {
        analyzers: [analyzer],
      },
    );

    const result = await pipeline.analyze(
      {
        source: { kind: "git", id: "commit-001" },
        request: {},
      },
      context,
    );

    expect(result.records).toHaveLength(1);
    expect(result.warnings).toContain(
      "Analyzer broken-analyzer failed. Deterministic analysis was preserved.",
    );
    expect(result.diagnostics).toContain("Analyzer failed.");
  });

  it("skips invalid source records and reports them", async () => {
    const pipeline = new AnalysisPipeline(
      new TestSource([
        change("change-001"),
        { ...change("change-002"), id: "" },
      ]),
    );

    const result = await pipeline.analyze(
      {
        source: { kind: "git", id: "commit-001" },
        request: {},
      },
      context,
    );

    expect(result.records).toHaveLength(1);
    expect(result.warnings).toContain(
      "Source record 2 was skipped because it is invalid.",
    );
  });
});

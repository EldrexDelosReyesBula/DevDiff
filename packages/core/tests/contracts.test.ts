import { describe, expect, it } from "vitest";
import { changeRecordSchema } from "../src/contracts/change";

describe("changeRecordSchema", () => {
  it("accepts a complete immutable change record", () => {
    const result = changeRecordSchema.parse({
      schemaVersion: 1,
      id: "change-001",
      source: {
        kind: "git",
        id: "commit-abc",
      },
      timestamp: "2026-12-22T12:00:00.000Z",
      contentHash: "sha256:abc",
      lifecycle: "captured",
      evidence: [
        {
          kind: "metadata",
          source: "git",
          contentHash: "sha256:def",
          observedAt: "2026-12-22T12:00:00.000Z",
          data: { filesChanged: 1 },
        },
      ],
    });

    expect(result.relationships).toEqual({
      related: [],
      reverts: [],
      supersedes: [],
    });
    expect(result.metadata).toEqual({});
  });

  it("rejects a record without a stable id", () => {
    expect(() =>
      changeRecordSchema.parse({
        schemaVersion: 1,
        id: "",
        source: { kind: "git", id: "commit-abc" },
        timestamp: "2026-12-22T12:00:00.000Z",
        contentHash: "sha256:abc",
        lifecycle: "captured",
        evidence: [],
      }),
    ).toThrow();
  });
});

import { describe, expect, it } from "vitest";
import { ChangeRecord } from "../src/contracts/change";
import { ChangelogEngine } from "../src/changelog/engine";

function change(
  id: string,
  kind: NonNullable<ChangeRecord["classification"]>["kind"],
  significance: NonNullable<
    ChangeRecord["classification"]
  >["significance"] = "medium",
): ChangeRecord {
  return {
    schemaVersion: 1,
    id,
    source: {
      kind: "git",
      id: `commit-${id}`,
    },
    timestamp: "2026-12-22T12:00:00.000Z",
    contentHash: `sha256:${id}`,
    lifecycle: "analyzed",
    evidence: [
      {
        kind: "metadata",
        source: "git",
        contentHash: `evidence:${id}`,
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
      kind,
      significance,
    },
    summary: `Changed ${id}`,
    metadata: {},
  };
}

describe("ChangelogEngine", () => {
  it("creates traceable entries for meaningful changes", () => {
    const result = new ChangelogEngine().generate([
      change("change-001", "feature"),
      change("change-002", "fix"),
    ]);

    expect(result.entries.map((entry) => entry.category)).toEqual([
      "Added",
      "Fixed",
    ]);
    expect(result.entries[0].evidence).toEqual([
      {
        changeId: "change-001",
        contentHash: "evidence:change-001",
      },
    ]);
  });

  it("does not create entries for noise or insignificant changes", () => {
    const noise = change("change-001", "refactor");
    noise.metadata.noise = true;
    const insignificant = change("change-002", "other", "none");

    const result = new ChangelogEngine().generate([noise, insignificant]);

    expect(result.entries).toEqual([]);
    expect(result.versionBump).toBe("none");
    expect(result.warnings).toHaveLength(2);
  });

  it("deduplicates records by content hash", () => {
    const first = change("change-001", "feature");
    const duplicate = change("change-002", "feature");
    duplicate.contentHash = first.contentHash;

    const result = new ChangelogEngine().generate([first, duplicate]);

    expect(result.entries).toHaveLength(1);
    expect(result.warnings).toContain(
      `Duplicate change content skipped: ${first.contentHash}`,
    );
  });

  it("suggests a major version for breaking changes", () => {
    const result = new ChangelogEngine().generate([
      change("change-001", "removed", "breaking"),
    ]);

    expect(result.entries[0].category).toBe("Removed");
    expect(result.versionBump).toBe("major");
    expect(result.versionReason).toBe("A breaking change was recorded.");
  });

  it("maps deprecated changes to the Deprecated category", () => {
    const result = new ChangelogEngine().generate([
      change("change-001", "deprecated"),
    ]);

    expect(result.entries[0].category).toBe("Deprecated");
  });
});

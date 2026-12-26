import { ChangeRecord } from "../contracts/change";
import { ChangelogEntry, changelogEntrySchema, VersionBump } from "./contracts";

export interface ChangelogEngineResult {
  entries: ChangelogEntry[];
  versionBump: VersionBump;
  versionReason: string;
  warnings: string[];
  diagnostics: string[];
}

const CATEGORY_BY_KIND: Record<
  NonNullable<ChangeRecord["classification"]>["kind"],
  ChangelogEntry["category"]
> = {
  feature: "Added",
  fix: "Fixed",
  refactor: "Changed",
  documentation: "Changed",
  dependency: "Changed",
  security: "Security",
  configuration: "Changed",
  removed: "Removed",
  deprecated: "Deprecated",
  other: "Changed",
};

function categoryFor(record: ChangeRecord): ChangelogEntry["category"] | null {
  if (!record.classification) {
    return null;
  }

  if (
    record.classification.significance === "none" ||
    record.metadata.noise === true
  ) {
    return null;
  }

  if (!record.summary) {
    return null;
  }

  return CATEGORY_BY_KIND[record.classification.kind];
}

function versionFor(records: ChangeRecord[]): {
  bump: VersionBump;
  reason: string;
} {
  const meaningful = records.filter(
    (record) =>
      record.classification &&
      record.classification.significance !== "none" &&
      record.metadata.noise !== true &&
      Boolean(record.summary),
  );

  if (meaningful.length === 0) {
    return {
      bump: "none",
      reason: "No meaningful change was recorded.",
    };
  }

  if (
    meaningful.some(
      (record) => record.classification?.significance === "breaking",
    )
  ) {
    return {
      bump: "major",
      reason: "A breaking change was recorded.",
    };
  }

  if (meaningful.some((record) => record.classification?.kind === "feature")) {
    return {
      bump: "minor",
      reason: "A feature change was recorded.",
    };
  }

  return {
    bump: "patch",
    reason: "A backwards-compatible change was recorded.",
  };
}

export class ChangelogEngine {
  generate(records: ChangeRecord[]): ChangelogEngineResult {
    const entries: ChangelogEntry[] = [];
    const warnings: string[] = [];
    const diagnostics: string[] = [];
    const seenHashes = new Set<string>();
    const seenIds = new Set<string>();

    for (const record of records) {
      const category = categoryFor(record);
      if (!category) {
        warnings.push(`Change ${record.id} did not produce a changelog entry.`);
        continue;
      }

      if (seenIds.has(record.id)) {
        warnings.push(`Duplicate change ID skipped: ${record.id}`);
        continue;
      }

      if (seenHashes.has(record.contentHash)) {
        warnings.push(
          `Duplicate change content skipped: ${record.contentHash}`,
        );
        continue;
      }

      const entry = {
        schemaVersion: 1 as const,
        id: `changelog:${record.id}`,
        category,
        title: record.summary as string,
        changeIds: [record.id],
        evidence: record.evidence.map((item) => ({
          changeId: record.id,
          contentHash: item.contentHash,
        })),
        lifecycle: "drafted" as const,
        metadata: {
          sourceKind: record.source.kind,
          sourceId: record.source.id,
        },
      };

      const validation = changelogEntrySchema.safeParse(entry);
      if (!validation.success) {
        diagnostics.push(
          `Change ${record.id} could not produce a valid entry.`,
        );
        continue;
      }

      entries.push(validation.data);
      seenIds.add(record.id);
      seenHashes.add(record.contentHash);
    }

    const version = versionFor(records);

    return {
      entries,
      versionBump: version.bump,
      versionReason: version.reason,
      warnings,
      diagnostics,
    };
  }
}

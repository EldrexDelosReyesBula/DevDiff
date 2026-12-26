import { ChangelogEntry, ChangeStateSnapshot } from "@eldrex/core";

export function renderChangelog(entries: ChangelogEntry[]): string {
  if (entries.length === 0) {
    return "No changelog entries.";
  }

  const categories = [
    "Added",
    "Changed",
    "Deprecated",
    "Removed",
    "Fixed",
    "Security",
  ] as const;

  const sections = categories
    .map((category) => {
      const matching = entries.filter((entry) => entry.category === category);
      if (matching.length === 0) {
        return null;
      }

      return `### ${category}\n\n${matching
        .map((entry) => `- ${entry.title}`)
        .join("\n")}`;
    })
    .filter((section): section is string => section !== null);

  return `# Changelog\n\n${sections.join("\n\n")}`;
}

export function renderStatus(snapshot: ChangeStateSnapshot): string {
  return [
    `Records: ${snapshot.records.length}`,
    `Active records: ${snapshot.activeRecordIds.length}`,
    `Invalid records: ${snapshot.invalidRecords.length}`,
    `Warnings: ${snapshot.warnings.length}`,
  ].join("\n");
}

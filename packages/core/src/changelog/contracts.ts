import { z } from "zod";

export const CHANGELOG_CATEGORIES = [
  "Added",
  "Changed",
  "Deprecated",
  "Removed",
  "Fixed",
  "Security",
] as const;

export const CHANGELOG_ENTRY_LIFECYCLES = [
  "drafted",
  "reviewed",
  "released",
  "excluded",
  "superseded",
] as const;

export const changelogEvidenceSchema = z.object({
  changeId: z.string().min(1),
  contentHash: z.string().min(1),
});

export const changelogEntrySchema = z.object({
  schemaVersion: z.literal(1),
  id: z.string().min(1),
  category: z.enum(CHANGELOG_CATEGORIES),
  title: z.string().min(1),
  changeIds: z.array(z.string().min(1)).min(1),
  evidence: z.array(changelogEvidenceSchema).min(1),
  lifecycle: z.enum(CHANGELOG_ENTRY_LIFECYCLES),
  metadata: z.record(z.unknown()).default({}),
});

export const versionBumpSchema = z.enum(["none", "patch", "minor", "major"]);

export type ChangelogEntry = z.infer<typeof changelogEntrySchema>;
export type VersionBump = z.infer<typeof versionBumpSchema>;

export const changelogEngineResultSchema = z.object({
  entries: z.array(changelogEntrySchema),
  versionBump: versionBumpSchema,
  versionReason: z.string().min(1),
  warnings: z.array(z.string()),
  diagnostics: z.array(z.string()),
});

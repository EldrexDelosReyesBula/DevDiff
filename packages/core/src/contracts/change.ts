import { z } from "zod";

export const SOURCE_KINDS = [
  "git",
  "filesystem",
  "agent",
  "ci",
  "plugin",
  "manual",
] as const;

export const CHANGE_LIFECYCLES = [
  "captured",
  "analyzed",
  "drafted",
  "reviewed",
  "released",
  "excluded",
  "reverted",
  "superseded",
] as const;

export const EVIDENCE_KINDS = [
  "metadata",
  "structure",
  "context",
  "ai",
] as const;

export const sourceReferenceSchema = z.object({
  kind: z.enum(SOURCE_KINDS),
  id: z.string().min(1),
  uri: z.string().min(1).optional(),
});

export const evidenceSchema = z.object({
  kind: z.enum(EVIDENCE_KINDS),
  source: z.string().min(1),
  contentHash: z.string().min(1),
  observedAt: z.string().datetime(),
  data: z.unknown(),
});

export const changeRelationshipsSchema = z.object({
  related: z.array(z.string().min(1)).default([]),
  reverts: z.array(z.string().min(1)).default([]),
  supersedes: z.array(z.string().min(1)).default([]),
});

export const changeClassificationSchema = z.object({
  kind: z.enum([
    "feature",
    "fix",
    "refactor",
    "documentation",
    "dependency",
    "security",
    "configuration",
    "removed",
    "deprecated",
    "other",
  ]),
  significance: z.enum(["none", "low", "medium", "high", "breaking"]),
});

export const changeRecordSchema = z.object({
  schemaVersion: z.literal(1),
  id: z.string().min(1),
  source: sourceReferenceSchema,
  timestamp: z.string().datetime(),
  contentHash: z.string().min(1),
  lifecycle: z.enum(CHANGE_LIFECYCLES),
  evidence: z.array(evidenceSchema),
  relationships: changeRelationshipsSchema.default({}),
  classification: changeClassificationSchema.optional(),
  summary: z.string().min(1).optional(),
  metadata: z.record(z.unknown()).default({}),
});

export type SourceReference = z.infer<typeof sourceReferenceSchema>;
export type Evidence = z.infer<typeof evidenceSchema>;
export type ChangeRelationships = z.infer<typeof changeRelationshipsSchema>;
export type ChangeClassification = z.infer<typeof changeClassificationSchema>;
export type ChangeRecord = z.infer<typeof changeRecordSchema>;

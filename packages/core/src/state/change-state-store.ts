import * as fs from "node:fs/promises";
import * as path from "node:path";
import { z } from "zod";
import { ChangeRecord, changeRecordSchema } from "../contracts/change";
import { DevDiffError } from "../errors/devdiff-error";

export interface InvalidHistoryRecord {
  line: number;
  reason: string;
  raw: string;
}

export interface ChangeStateLoadResult {
  records: ChangeRecord[];
  invalidRecords: InvalidHistoryRecord[];
  warnings: string[];
}

export interface ChangeStateMergeResult {
  added: number;
  duplicates: number;
  conflicts: number;
  invalid: number;
  warnings: string[];
}

export interface ChangeStateSnapshot {
  schemaVersion: 1;
  generatedAt: string;
  records: ChangeRecord[];
  activeRecordIds: string[];
  invalidRecords: InvalidHistoryRecord[];
  warnings: string[];
}

export const invalidHistoryRecordSchema = z.object({
  line: z.number().int().positive(),
  reason: z.string().min(1),
  raw: z.string(),
});

export const changeStateSnapshotSchema = z.object({
  schemaVersion: z.literal(1),
  generatedAt: z.string().datetime(),
  records: z.array(changeRecordSchema),
  activeRecordIds: z.array(z.string().min(1)),
  invalidRecords: z.array(invalidHistoryRecordSchema),
  warnings: z.array(z.string()),
});

export const changeStateMergeResultSchema = z.object({
  added: z.number().int().nonnegative(),
  duplicates: z.number().int().nonnegative(),
  conflicts: z.number().int().nonnegative(),
  invalid: z.number().int().nonnegative(),
  warnings: z.array(z.string()),
});

export interface ChangeStateStoreOptions {
  historyPath?: string;
  snapshotPath?: string;
}

function canonicalize(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(canonicalize);
  }

  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([key, item]) => [key, canonicalize(item)]),
    );
  }

  return value;
}

function canonicalJson(value: unknown): string {
  return JSON.stringify(canonicalize(value));
}

function canonicalRecordContent(record: ChangeRecord): string {
  return canonicalJson({
    ...record,
    timestamp: "",
    evidence: record.evidence.map((item) => ({
      ...item,
      observedAt: "",
    })),
  });
}

function isNodeError(error: unknown): error is NodeJS.ErrnoException {
  return error instanceof Error && "code" in error;
}

export class ChangeStateStore {
  private readonly historyPath: string;
  private readonly snapshotPath: string;

  constructor(projectRoot: string, options: ChangeStateStoreOptions = {}) {
    this.historyPath =
      options.historyPath ??
      path.join(projectRoot, ".devdiff", "history", "changes.jsonl");
    this.snapshotPath =
      options.snapshotPath ?? path.join(projectRoot, ".devdiff", "state.json");
  }

  async load(): Promise<ChangeStateLoadResult> {
    let contents: string;

    try {
      contents = await fs.readFile(this.historyPath, "utf8");
    } catch (error) {
      if (isNodeError(error) && error.code === "ENOENT") {
        return {
          records: [],
          invalidRecords: [],
          warnings: [],
        };
      }

      throw new DevDiffError({
        code: "state_invalid",
        message: "Could not read the change history.",
        retryable: true,
        fix: "Check file permissions and try again.",
        cause: error,
      });
    }

    const records: ChangeRecord[] = [];
    const invalidRecords: InvalidHistoryRecord[] = [];
    const warnings: string[] = [];
    const seen = new Map<string, string>();

    for (const [index, raw] of contents.split(/\r?\n/).entries()) {
      if (!raw.trim()) {
        continue;
      }

      let parsed: unknown;
      try {
        parsed = JSON.parse(raw);
      } catch (error) {
        invalidRecords.push({
          line: index + 1,
          reason:
            error instanceof Error
              ? error.message
              : "The line is not valid JSON.",
          raw,
        });
        continue;
      }

      const validation = changeRecordSchema.safeParse(parsed);
      if (!validation.success) {
        invalidRecords.push({
          line: index + 1,
          reason: validation.error.issues
            .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
            .join("; "),
          raw,
        });
        continue;
      }

      const record = validation.data;
      const serialized = canonicalRecordContent(record);
      const previous = seen.get(record.id);

      if (previous === serialized) {
        continue;
      }

      if (previous) {
        invalidRecords.push({
          line: index + 1,
          reason: `Record ID ${record.id} has conflicting content.`,
          raw,
        });
        continue;
      }

      seen.set(record.id, serialized);
      records.push(record);
    }

    if (invalidRecords.length > 0) {
      warnings.push(
        `${invalidRecords.length} invalid change history record(s) were skipped.`,
      );
    }

    return {
      records,
      invalidRecords,
      warnings,
    };
  }

  async merge(records: ChangeRecord[]): Promise<ChangeStateMergeResult> {
    const current = await this.load();
    const currentById = new Map(
      current.records.map((record) => [
        record.id,
        canonicalRecordContent(record),
      ]),
    );
    const toAppend: ChangeRecord[] = [];
    let duplicates = 0;
    let conflicts = 0;
    let invalid = 0;

    for (const candidate of records) {
      const validation = changeRecordSchema.safeParse(candidate);
      if (!validation.success) {
        invalid += 1;
        continue;
      }

      const record = validation.data;
      const serialized = canonicalRecordContent(record);
      const existing = currentById.get(record.id);

      if (existing === serialized) {
        duplicates += 1;
        continue;
      }

      if (existing) {
        conflicts += 1;
        continue;
      }

      currentById.set(record.id, serialized);
      toAppend.push(record);
    }

    if (toAppend.length > 0) {
      await fs.mkdir(path.dirname(this.historyPath), { recursive: true });
      const lines = toAppend.map((record) => JSON.stringify(record)).join("\n");
      await fs.appendFile(this.historyPath, `${lines}\n`, "utf8");
    }

    const warnings: string[] = [];
    if (invalid > 0) {
      warnings.push(`${invalid} invalid record(s) were not added.`);
    }
    if (conflicts > 0) {
      warnings.push(
        `${conflicts} conflicting record(s) were not added. Resolve the record IDs before retrying.`,
      );
    }

    return {
      added: toAppend.length,
      duplicates,
      conflicts,
      invalid,
      warnings,
    };
  }

  async rebuild(): Promise<ChangeStateSnapshot> {
    const loaded = await this.load();
    const inactiveIds = new Set<string>();

    for (const record of loaded.records) {
      if (
        record.lifecycle === "reverted" ||
        record.lifecycle === "superseded" ||
        record.lifecycle === "excluded"
      ) {
        inactiveIds.add(record.id);
      }

      for (const id of record.relationships.reverts) {
        inactiveIds.add(id);
      }
      for (const id of record.relationships.supersedes) {
        inactiveIds.add(id);
      }
    }

    const activeRecordIds = loaded.records
      .filter((record) => !inactiveIds.has(record.id))
      .map((record) => record.id);

    const snapshot: ChangeStateSnapshot = {
      schemaVersion: 1,
      generatedAt: new Date().toISOString(),
      records: loaded.records,
      activeRecordIds,
      invalidRecords: loaded.invalidRecords,
      warnings: loaded.warnings,
    };

    await fs.mkdir(path.dirname(this.snapshotPath), { recursive: true });
    await fs.writeFile(
      this.snapshotPath,
      `${JSON.stringify(snapshot, null, 2)}\n`,
      "utf8",
    );

    return snapshot;
  }
}

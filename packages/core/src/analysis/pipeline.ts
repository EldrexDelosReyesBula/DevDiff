import { ChangeRecord, changeRecordSchema } from "../contracts/change";
import { OperationContext } from "../contracts/operation";
import { DevDiffError } from "../errors/devdiff-error";
import {
  AnalysisAnalyzer,
  AnalysisCache,
  AnalysisLevel,
  AnalysisPipelineResult,
  AnalysisSource,
  AnalysisSourceInput,
  AnalysisUpdate,
} from "./contracts";
import { InMemoryAnalysisCache } from "./cache";

const LEVEL_ORDER: AnalysisLevel[] = [
  "metadata",
  "structure",
  "context",
  "interpretation",
];

function mergeUpdate(
  record: ChangeRecord,
  update: AnalysisUpdate,
): ChangeRecord {
  return {
    ...record,
    ...update,
    evidence:
      update.evidence !== undefined
        ? [...record.evidence, ...update.evidence]
        : record.evidence,
    relationships:
      update.relationships !== undefined
        ? {
            related: [
              ...record.relationships.related,
              ...(update.relationships.related ?? []),
            ],
            reverts: [
              ...record.relationships.reverts,
              ...(update.relationships.reverts ?? []),
            ],
            supersedes: [
              ...record.relationships.supersedes,
              ...(update.relationships.supersedes ?? []),
            ],
          }
        : record.relationships,
    metadata:
      update.metadata !== undefined
        ? { ...record.metadata, ...update.metadata }
        : record.metadata,
  };
}

function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  name: string,
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timeout = setTimeout(() => {
      reject(
        new DevDiffError({
          code: "operation_failed",
          message: `Analysis timed out: ${name}`,
          retryable: true,
          fix: "Increase the analysis timeout or disable the analyzer.",
        }),
      );
    }, timeoutMs);

    promise.then(
      (value) => {
        clearTimeout(timeout);
        resolve(value);
      },
      (error) => {
        clearTimeout(timeout);
        reject(error);
      },
    );
  });
}

export interface AnalysisPipelineOptions {
  analyzers?: AnalysisAnalyzer[];
  cache?: AnalysisCache;
  timeoutMs?: number;
}

export class AnalysisPipeline {
  private readonly analyzers: AnalysisAnalyzer[];
  private readonly cache: AnalysisCache;
  private readonly timeoutMs: number;

  constructor(
    private readonly source: AnalysisSource,
    options: AnalysisPipelineOptions = {},
  ) {
    this.analyzers = options.analyzers ?? [];
    this.cache = options.cache ?? new InMemoryAnalysisCache();
    this.timeoutMs = options.timeoutMs ?? 10_000;
  }

  async analyze(
    input: AnalysisSourceInput,
    context: OperationContext,
  ): Promise<AnalysisPipelineResult> {
    if (context.signal?.aborted) {
      throw new DevDiffError({
        code: "operation_failed",
        message: "Analysis was cancelled.",
        retryable: false,
      });
    }

    let sourceRecords: ChangeRecord[];
    try {
      sourceRecords = await withTimeout(
        this.source.read(input, context),
        this.timeoutMs,
        `source ${this.source.name}`,
      );
    } catch (error) {
      if (error instanceof DevDiffError) {
        throw error;
      }

      throw new DevDiffError({
        code: "operation_failed",
        message: `Could not read changes from source ${this.source.name}.`,
        retryable: true,
        fix: "Check the source configuration and try again.",
        cause: error,
      });
    }

    const records: ChangeRecord[] = [];
    const warnings: string[] = [];
    const diagnostics: string[] = [];
    let cacheHits = 0;

    for (const [index, candidate] of sourceRecords.entries()) {
      const validation = changeRecordSchema.safeParse(candidate);
      if (!validation.success) {
        warnings.push(
          `Source record ${index + 1} was skipped because it is invalid.`,
        );
        diagnostics.push(
          validation.error.issues
            .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
            .join("; "),
        );
        continue;
      }

      let record = validation.data;

      for (const level of LEVEL_ORDER) {
        const analyzers = this.analyzers.filter(
          (analyzer) => analyzer.level === level,
        );

        for (const analyzer of analyzers) {
          const key = `${level}:${analyzer.name}:${record.contentHash}`;
          const cached = await this.cache.get(key);
          if (cached) {
            record = mergeUpdate(record, cached);
            cacheHits += 1;
            continue;
          }

          try {
            const update = await withTimeout(
              analyzer.analyze(record, context),
              this.timeoutMs,
              `analyzer ${analyzer.name}`,
            );
            record = mergeUpdate(record, update);
            await this.cache.set(key, update);
          } catch (error) {
            const message =
              error instanceof Error
                ? error.message
                : "Unknown analyzer error.";
            warnings.push(
              `Analyzer ${analyzer.name} failed. Deterministic analysis was preserved.`,
            );
            diagnostics.push(message);
          }
        }
      }

      records.push(record);
    }

    return {
      records,
      warnings,
      diagnostics,
      cacheHits,
    };
  }
}

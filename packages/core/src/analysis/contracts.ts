import { ChangeRecord, SourceReference } from "../contracts/change";
import { OperationContext } from "../contracts/operation";

export type AnalysisLevel =
  "metadata" | "structure" | "context" | "interpretation";

export interface AnalysisSourceInput {
  source: SourceReference;
  request: unknown;
}

export interface AnalysisSource {
  name: string;
  read(
    input: AnalysisSourceInput,
    context: OperationContext,
  ): Promise<ChangeRecord[]>;
}

export type AnalysisUpdate = Partial<
  Pick<
    ChangeRecord,
    "evidence" | "relationships" | "classification" | "summary" | "metadata"
  >
>;

export interface AnalysisAnalyzer {
  name: string;
  level: AnalysisLevel;
  analyze(
    record: ChangeRecord,
    context: OperationContext,
  ): Promise<AnalysisUpdate>;
}

export interface AnalysisCache {
  get(key: string): Promise<AnalysisUpdate | undefined>;
  set(key: string, update: AnalysisUpdate): Promise<void>;
}

export interface AnalysisPipelineResult {
  records: ChangeRecord[];
  warnings: string[];
  diagnostics: string[];
  cacheHits: number;
}

import { changeClassificationSchema, ChangeRecord } from "../contracts/change";
import { OperationContext } from "../contracts/operation";
import { AnalysisAnalyzer, AnalysisUpdate } from "./contracts";

export class DeterministicAnalyzer implements AnalysisAnalyzer {
  readonly name = "deterministic";
  readonly level = "metadata" as const;

  async analyze(
    record: ChangeRecord,
    _context: OperationContext,
  ): Promise<AnalysisUpdate> {
    const classification = changeClassificationSchema.safeParse({
      kind: record.metadata.changeKind,
      significance: record.metadata.changeSignificance,
    });

    if (!classification.success) {
      return {};
    }

    return {
      classification: classification.data,
    };
  }
}

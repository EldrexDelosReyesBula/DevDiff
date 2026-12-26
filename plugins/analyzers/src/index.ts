import {
  AnalysisAnalyzer,
  AnalysisUpdate,
  ChangeRecord,
  changeRecordSchema,
  OperationContext,
  Plugin,
  PluginCapability,
  PluginContext,
  PluginManifest,
} from "@eldrex/core";

export class TextChangeAnalyzer implements AnalysisAnalyzer, Plugin {
  readonly name = "text-change";
  readonly level = "structure" as const;
  readonly manifest: PluginManifest = {
    schemaVersion: 1,
    id: "devdiff.text-analyzer",
    name: "Text change analyzer",
    version: "2.0.0",
    trustTier: "built-in",
    runtime: "in-process",
    capabilities: ["analysis.classify"],
    permissions: {},
  };

  async activate(_context: PluginContext): Promise<void> {}

  async analyze(
    record: ChangeRecord,
    _context: OperationContext,
  ): Promise<AnalysisUpdate> {
    const evidence = record.evidence.find((item) => item.kind === "metadata");
    const status =
      evidence?.data && typeof evidence.data === "object"
        ? (evidence.data as { status?: string }).status
        : undefined;

    if (!status) {
      return {};
    }

    return {
      classification: {
        kind:
          status[0] === "A"
            ? "feature"
            : status[0] === "D"
              ? "removed"
              : "other",
        significance: status[0] === "D" ? "medium" : "low",
      },
    };
  }

  async execute(
    capability: PluginCapability,
    input: unknown,
    context: PluginContext,
  ): Promise<unknown> {
    if (capability !== "analysis.classify") {
      throw new Error(`Unsupported capability: ${capability}`);
    }

    return this.analyze(changeRecordSchema.parse(input), {
      projectRoot: context.projectRoot,
      requestId: context.requestId,
    });
  }

  async deactivate(): Promise<void> {}
}

import {
  AnalysisPipelineResult,
  ChangeStateSnapshot,
  ChangelogEngineResult,
  createDevDiffCore,
  DevDiffCore,
  OperationContext,
} from "@eldrex/core";
import { GitSource } from "@eldrex/git-source";
import { TextChangeAnalyzer } from "@eldrex/analyzers";

export interface CiRunResult {
  ok: boolean;
  records: unknown[];
  changelog: unknown;
  errors: string[];
}

export async function runCi(
  projectRoot: string,
  core: DevDiffCore = createDevDiffCore({
    source: new GitSource(),
    analyzers: [new TextChangeAnalyzer()],
  }),
): Promise<CiRunResult> {
  const context: OperationContext = {
    projectRoot,
    requestId: `ci-${Date.now()}`,
  };
  const errors: string[] = [];

  const sync = await core.execute<ChangeStateSnapshot>(
    "state.sync",
    {},
    context,
  );
  if (!sync.ok) {
    errors.push(sync.error.message);
  }

  const analysis = await core.execute<AnalysisPipelineResult>(
    "analysis.analyze",
    {
      source: { kind: "git", id: "git" },
      request: { mode: "staged" },
    },
    context,
  );
  if (!analysis.ok) {
    errors.push(analysis.error.message);
    return { ok: false, records: [], changelog: null, errors };
  }

  const changelog = await core.execute<ChangelogEngineResult>(
    "changelog.generate",
    { records: analysis.value.records },
    context,
  );
  if (!changelog.ok) {
    errors.push(changelog.error.message);
  }

  return {
    ok: errors.length === 0,
    records: analysis.value.records,
    changelog: changelog.ok ? changelog.value : null,
    errors,
  };
}

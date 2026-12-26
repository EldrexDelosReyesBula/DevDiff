import * as vscode from "vscode";
import {
  AnalysisPipelineResult,
  ChangeRecord,
  ChangeStateSnapshot,
  ChangelogEngineResult,
  createDevDiffCore,
  OperationContext,
} from "@eldrex/core";
import { GitSource } from "@eldrex/git-source";
import { TextChangeAnalyzer } from "@eldrex/analyzers";

function projectRoot(): string {
  return vscode.workspace.workspaceFolders?.[0]?.uri.fsPath ?? process.cwd();
}

function operationContext(): OperationContext {
  return {
    projectRoot: projectRoot(),
    requestId: `vscode-${Date.now()}`,
  };
}

type TreeNodeKind = "state" | "changes" | "change" | "empty";

class DevDiffTreeItem extends vscode.TreeItem {
  constructor(
    label: string,
    collapsibleState: vscode.TreeItemCollapsibleState,
    readonly kind: TreeNodeKind,
    options: {
      description?: string;
      tooltip?: string;
      icon?: vscode.ThemeIcon;
      command?: vscode.Command;
    } = {},
  ) {
    super(label, collapsibleState);
    this.description = options.description;
    this.tooltip = options.tooltip;
    this.iconPath = options.icon;
    this.command = options.command;
  }
}

class DevDiffTreeProvider implements vscode.TreeDataProvider<DevDiffTreeItem> {
  private readonly changeEmitter = new vscode.EventEmitter<
    DevDiffTreeItem | undefined
  >();
  readonly onDidChangeTreeData = this.changeEmitter.event;

  private changes: ChangeRecord[] = [];
  private stateDescription = "Not loaded";
  private stateTooltip = "Refresh project state to load saved records.";

  getTreeItem(item: DevDiffTreeItem): vscode.TreeItem {
    return item;
  }

  getChildren(item?: DevDiffTreeItem): DevDiffTreeItem[] {
    if (item?.kind === "changes") {
      if (this.changes.length === 0) {
        return [
          new DevDiffTreeItem(
            "No staged changes analyzed",
            vscode.TreeItemCollapsibleState.None,
            "empty",
            { icon: new vscode.ThemeIcon("info") },
          ),
        ];
      }

      return this.changes.map((record) => {
        const classification = record.classification;
        const evidence = record.evidence[0];
        const details = [
          record.summary ?? record.id,
          classification
            ? `${classification.kind} · ${classification.significance}`
            : "Unclassified",
          evidence ? `${evidence.kind} evidence` : undefined,
        ]
          .filter(Boolean)
          .join("\n");

        return new DevDiffTreeItem(
          record.summary ?? record.id,
          vscode.TreeItemCollapsibleState.None,
          "change",
          {
            description: classification?.kind ?? "unclassified",
            tooltip: details,
            icon: new vscode.ThemeIcon("diff"),
            command: {
              command: "devdiff.showChangeDetails",
              title: "Show Change Details",
              arguments: [record],
            },
          },
        );
      });
    }

    if (item) {
      return [];
    }

    return [
      new DevDiffTreeItem(
        "Project state",
        vscode.TreeItemCollapsibleState.None,
        "state",
        {
          description: this.stateDescription,
          tooltip: this.stateTooltip,
          icon: new vscode.ThemeIcon("database"),
          command: {
            command: "devdiff.status",
            title: "Refresh Project State",
          },
        },
      ),
      new DevDiffTreeItem(
        `Staged changes (${this.changes.length})`,
        vscode.TreeItemCollapsibleState.Expanded,
        "changes",
        {
          tooltip: "Changes from the most recent staged Git analysis.",
          icon: new vscode.ThemeIcon("diff"),
        },
      ),
    ];
  }

  setChanges(changes: ChangeRecord[]): void {
    this.changes = changes;
    this.changeEmitter.fire(undefined);
  }

  setState(snapshot: ChangeStateSnapshot): void {
    this.stateDescription = `${snapshot.records.length} saved record(s)`;
    this.stateTooltip = [
      ...snapshot.warnings,
      ...snapshot.invalidRecords.map(
        (record) => `Line ${record.line}: ${record.reason}`,
      ),
    ].join("\n");
    if (!this.stateTooltip) {
      this.stateTooltip = "Saved project state is valid.";
    }
    this.changeEmitter.fire(undefined);
  }

  dispose(): void {
    this.changeEmitter.dispose();
  }
}

function escapeMarkdown(value: string): string {
  return value.replace(/[\\`*_{}()[\]#+\-.!|>]/g, "\\$&");
}

function changelogPreview(result: ChangelogEngineResult): string {
  const categories = new Map<string, string[]>();
  for (const entry of result.entries) {
    const titles = categories.get(entry.category) ?? [];
    titles.push(`- ${escapeMarkdown(entry.title)}`);
    categories.set(entry.category, titles);
  }

  const sections = [...categories]
    .map(([category, entries]) => `## ${category}\n\n${entries.join("\n")}`)
    .join("\n\n");
  const warnings =
    result.warnings.length > 0
      ? `\n\n## Warnings\n\n${result.warnings.map((warning) => `- ${escapeMarkdown(warning)}`).join("\n")}`
      : "";
  const diagnostics =
    result.diagnostics.length > 0
      ? `\n\n## Diagnostics\n\n${result.diagnostics.map((diagnostic) => `- ${escapeMarkdown(diagnostic)}`).join("\n")}`
      : "";

  return [
    "# Changelog preview",
    "",
    `Version bump: **${result.versionBump}**`,
    "",
    escapeMarkdown(result.versionReason),
    "",
    sections || "No changelog entries were generated.",
    warnings,
    diagnostics,
    "",
  ].join("\n");
}

export function activate(context: vscode.ExtensionContext): void {
  const core = createDevDiffCore({
    source: new GitSource(),
    analyzers: [new TextChangeAnalyzer()],
  });
  const treeProvider = new DevDiffTreeProvider();
  let lastAnalysis: AnalysisPipelineResult | undefined;

  context.subscriptions.push(
    treeProvider,
    vscode.window.registerTreeDataProvider("devdiff.changes", treeProvider),
    vscode.commands.registerCommand("devdiff.status", async () => {
      const result = await core.execute<ChangeStateSnapshot>(
        "state.sync",
        {},
        operationContext(),
      );
      if (!result.ok) {
        await vscode.window.showErrorMessage(
          `DevDiff: ${result.error.message}`,
        );
        return;
      }

      treeProvider.setState(result.value);
      const issueCount =
        result.value.warnings.length + result.value.invalidRecords.length;
      if (issueCount > 0) {
        await vscode.window.showWarningMessage(
          `DevDiff: Loaded state with ${issueCount} warning(s) or invalid record(s). See Project state for details.`,
        );
      } else {
        await vscode.window.showInformationMessage(
          `DevDiff: ${result.value.records.length} saved record(s) loaded.`,
        );
      }
    }),
    vscode.commands.registerCommand("devdiff.analyze", async () => {
      await vscode.window.withProgress(
        {
          location: vscode.ProgressLocation.Notification,
          title: "Analyzing staged changes",
        },
        async () => {
          const result = await core.execute<AnalysisPipelineResult>(
            "analysis.analyze",
            {
              source: { kind: "git", id: "git" },
              request: { mode: "staged" },
            },
            operationContext(),
          );
          if (!result.ok) {
            await vscode.window.showErrorMessage(
              `DevDiff: ${result.error.message}`,
            );
            return;
          }

          lastAnalysis = result.value;
          treeProvider.setChanges(result.value.records);
          const issueCount =
            result.value.warnings.length + result.value.diagnostics.length;
          if (issueCount > 0) {
            await vscode.window.showWarningMessage(
              `DevDiff: Analysis completed with ${issueCount} warning(s) or diagnostic(s).`,
            );
          } else {
            await vscode.window.showInformationMessage(
              `DevDiff: ${result.value.records.length} staged change(s) analyzed.`,
            );
          }
        },
      );
    }),
    vscode.commands.registerCommand("devdiff.generate", async () => {
      if (!lastAnalysis) {
        await vscode.window.showInformationMessage(
          "DevDiff: Analyze staged changes before generating a preview.",
        );
        return;
      }

      const result = await core.execute<ChangelogEngineResult>(
        "changelog.generate",
        { records: lastAnalysis.records },
        operationContext(),
      );
      if (!result.ok) {
        await vscode.window.showErrorMessage(
          `DevDiff: ${result.error.message}`,
        );
        return;
      }

      const document = await vscode.workspace.openTextDocument({
        language: "markdown",
        content: changelogPreview(result.value),
      });
      await vscode.window.showTextDocument(document, {
        viewColumn: vscode.ViewColumn.Beside,
        preview: true,
      });
    }),
    vscode.commands.registerCommand("devdiff.sync", async () => {
      const result = await core.execute<ChangeStateSnapshot>(
        "state.sync",
        {},
        operationContext(),
      );
      if (!result.ok) {
        await vscode.window.showErrorMessage(
          `DevDiff: ${result.error.message}`,
        );
        return;
      }

      treeProvider.setState(result.value);
      const invalidCount = result.value.invalidRecords.length;
      const issueCount = invalidCount + result.value.warnings.length;
      if (issueCount > 0) {
        await vscode.window.showWarningMessage(
          `DevDiff: State refresh found ${issueCount} warning(s) or invalid record(s). See Project state for details.`,
        );
      }
    }),
    vscode.commands.registerCommand(
      "devdiff.showChangeDetails",
      async (record: ChangeRecord) => {
        const evidence = record.evidence
          .map(
            (item) =>
              `${item.kind} evidence from ${item.source}\n${JSON.stringify(item.data, null, 2)}`,
          )
          .join("\n\n");
        const content = [
          "Change details",
          "",
          `Summary: ${record.summary ?? record.id}`,
          `Classification: ${record.classification?.kind ?? "unclassified"}`,
          `Significance: ${record.classification?.significance ?? "unknown"}`,
          `Source: ${record.source.kind} (${record.source.id})`,
          `Lifecycle: ${record.lifecycle}`,
          "",
          "Evidence",
          evidence || "No evidence recorded.",
          "",
        ].join("\n");

        const document = await vscode.workspace.openTextDocument({
          language: "plaintext",
          content,
        });
        await vscode.window.showTextDocument(document, {
          viewColumn: vscode.ViewColumn.Beside,
          preview: true,
        });
      },
    ),
  );
}

export function deactivate(): void {}

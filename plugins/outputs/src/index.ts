import {
  ChangelogEngineResult,
  ChangelogEntry,
  Plugin,
  PluginCapability,
  PluginContext,
  PluginManifest,
} from "@eldrex/core";

export function renderMarkdown(entries: ChangelogEntry[]): string {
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
      return matching.length > 0
        ? `### ${category}\n\n${matching
            .map((entry) => `- ${entry.title}`)
            .join("\n")}`
        : null;
    })
    .filter((section): section is string => section !== null);

  return `# Changelog\n\n${sections.join("\n\n")}`;
}

export class MarkdownOutputPlugin implements Plugin {
  readonly manifest: PluginManifest = {
    schemaVersion: 1,
    id: "devdiff.markdown-output",
    name: "Markdown output",
    version: "2.0.0",
    trustTier: "built-in",
    runtime: "in-process",
    capabilities: ["output.export"],
    permissions: {},
  };

  async activate(_context: PluginContext): Promise<void> {}

  async execute(
    capability: PluginCapability,
    input: unknown,
    _context: PluginContext,
  ): Promise<unknown> {
    if (capability !== "output.export") {
      throw new Error(`Unsupported capability: ${capability}`);
    }

    return renderMarkdown((input as ChangelogEngineResult).entries);
  }

  async deactivate(): Promise<void> {}
}

export class JsonOutputPlugin implements Plugin {
  readonly manifest: PluginManifest = {
    schemaVersion: 1,
    id: "devdiff.json-output",
    name: "JSON output",
    version: "2.0.0",
    trustTier: "built-in",
    runtime: "in-process",
    capabilities: ["output.export"],
    permissions: {},
  };

  async activate(_context: PluginContext): Promise<void> {}

  async execute(
    capability: PluginCapability,
    input: unknown,
    _context: PluginContext,
  ): Promise<unknown> {
    if (capability !== "output.export") {
      throw new Error(`Unsupported capability: ${capability}`);
    }

    return JSON.stringify(input, null, 2);
  }

  async deactivate(): Promise<void> {}
}

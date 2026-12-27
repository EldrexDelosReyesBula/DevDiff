import fs from "node:fs";
import path from "node:path";

export interface PageMeta {
  /** URL-safe identifier. Also used for the raw Markdown file name. */
  slug: string;
  /** Page title used in navigation, search, and metadata. */
  title: string;
  /** Short label for the sidebar when the full title is long. */
  navTitle?: string;
  /** One-sentence summary used in metadata, search, and cards. */
  description: string;
  /** Sidebar group. */
  group: string;
  /** Iconoir icon name. */
  icon: string;
  /** Markdown source path relative to the docs directory. */
  file: string;
  /** Source path relative to the repository root, used for "Edit on GitHub". */
  repoPath: string;
}

export interface NavGroup {
  label: string;
  pages: LoadedPage[];
}

export interface LoadedPage extends PageMeta {
  markdown: string;
  route: string;
  rawPath: string;
  editUrl: string;
}

export const REPO_URL = "https://github.com/EldrexDelosReyesBula/DevDiff";
export const VERSION_LABEL = "v2.0";

export const NAV_GROUPS: Array<{ label: string; slugs: string[] }> = [
  { label: "Start", slugs: ["overview", "getting-started"] },
  { label: "Interfaces", slugs: ["cli", "vscode", "mcp", "ci"] },
  {
    label: "Reference",
    slugs: [
      "architecture",
      "change-records",
      "project-state",
      "plugins",
      "ai",
    ],
  },
  {
    label: "Project",
    slugs: [
      "contributing",
      "writing",
      "roadmap",
      "troubleshooting",
      "changelog",
    ],
  },
];

export const PAGE_META: PageMeta[] = [
  {
    slug: "overview",
    title: "Overview",
    description:
      "What DevDiff is, how changes become changelog entries, and where to start.",
    group: "Start",
    icon: "spark",
    file: "pages/overview.md",
    repoPath: "docs/pages/overview.md",
  },
  {
    slug: "getting-started",
    title: "Getting started",
    description:
      "Install dependencies, build the workspace, initialize project state, and run your first analysis.",
    group: "Start",
    icon: "rocket",
    file: "pages/getting-started.md",
    repoPath: "docs/pages/getting-started.md",
  },
  {
    slug: "cli",
    title: "CLI reference",
    navTitle: "CLI",
    description:
      "Commands, options, JSON output shapes, and exit codes for the DevDiff command-line interface.",
    group: "Interfaces",
    icon: "terminal",
    file: "pages/cli.md",
    repoPath: "docs/pages/cli.md",
  },
  {
    slug: "vscode",
    title: "VS Code extension",
    navTitle: "VS Code",
    description:
      "Install the extension from a VSIX or build it from source, then review staged changes and preview generated changelogs.",
    group: "Interfaces",
    icon: "computer",
    file: "pages/vscode.md",
    repoPath: "docs/pages/vscode.md",
  },
  {
    slug: "mcp",
    title: "MCP server",
    navTitle: "MCP",
    description:
      "Expose project status and Git change analysis to MCP clients over standard input and output.",
    group: "Interfaces",
    icon: "network",
    file: "pages/mcp.md",
    repoPath: "docs/pages/mcp.md",
  },
  {
    slug: "ci",
    title: "CI integration",
    navTitle: "CI",
    description:
      "Run change analysis and changelog generation inside a CI script with the @eldrex/ci adapter.",
    group: "Interfaces",
    icon: "server",
    file: "pages/ci.md",
    repoPath: "docs/pages/ci.md",
  },
  {
    slug: "architecture",
    title: "Architecture",
    description:
      "Core boundaries, packages, operations, errors, events, and the analysis pipeline.",
    group: "Reference",
    icon: "component",
    file: "pages/architecture.md",
    repoPath: "docs/pages/architecture.md",
  },
  {
    slug: "change-records",
    title: "Change records",
    description:
      "Schema reference for change records, evidence, classification, lifecycles, and relationships.",
    group: "Reference",
    icon: "page-edit",
    file: "pages/change-records.md",
    repoPath: "docs/pages/change-records.md",
  },
  {
    slug: "project-state",
    title: "Project state",
    description:
      "How .devdiff stores history and snapshots, how records merge, and how to recover from conflicts.",
    group: "Reference",
    icon: "database",
    file: "pages/project-state.md",
    repoPath: "docs/pages/project-state.md",
  },
  {
    slug: "plugins",
    title: "Plugins",
    description:
      "Plugin manifests, capabilities, permission scopes, trust tiers, runtime isolation, and audit logs.",
    group: "Reference",
    icon: "puzzle",
    file: "pages/plugins.md",
    repoPath: "docs/pages/plugins.md",
  },
  {
    slug: "ai",
    title: "AI access",
    description:
      "Machine-readable documentation endpoints, llms.txt, structured metadata, and the MCP interface.",
    group: "Reference",
    icon: "brain",
    file: "pages/ai.md",
    repoPath: "docs/pages/ai.md",
  },
  {
    slug: "contributing",
    title: "Contributing",
    description:
      "Set up the repository, run quality checks, add documentation pages, and follow review rules.",
    group: "Project",
    icon: "community",
    file: "pages/contributing.md",
    repoPath: "docs/pages/contributing.md",
  },
  {
    slug: "writing",
    title: "Writing standard",
    description:
      "Rules for documentation, changelogs, code comments, CLI output, and error messages.",
    group: "Project",
    icon: "edit-pencil",
    file: "pages/writing.md",
    repoPath: "docs/pages/writing.md",
  },
  {
    slug: "roadmap",
    title: "Roadmap and status",
    navTitle: "Roadmap",
    description:
      "What works in the v2 prerelease today, what is planned next, and where the source of truth lives.",
    group: "Project",
    icon: "map",
    file: "pages/roadmap.md",
    repoPath: "docs/pages/roadmap.md",
  },
  {
    slug: "troubleshooting",
    title: "Troubleshooting",
    description:
      "Causes and fixes for common setup, Git, CLI, VS Code, MCP, and project state errors.",
    group: "Project",
    icon: "bug",
    file: "pages/troubleshooting.md",
    repoPath: "docs/pages/troubleshooting.md",
  },
  {
    slug: "changelog",
    title: "Changelog",
    description:
      "Completed changes in DevDiff v2, grouped by version and change category.",
    group: "Project",
    icon: "journal",
    file: "../CHANGELOG.md",
    repoPath: "CHANGELOG.md",
  },
];

export function routeFor(slug: string): string {
  return slug === "overview" ? "/" : `/${slug}/`;
}

export function rawPathFor(slug: string): string {
  return `/${slug}.md`;
}

export function loadPages(docsRoot: string): LoadedPage[] {
  return PAGE_META.map((meta) => {
    const sourcePath = path.resolve(docsRoot, meta.file);
    const markdown = fs.readFileSync(sourcePath, "utf8").replace(/\r\n/g, "\n");
    return {
      ...meta,
      markdown,
      route: routeFor(meta.slug),
      rawPath: rawPathFor(meta.slug),
      editUrl: `${REPO_URL}/edit/main/${meta.repoPath}`,
    };
  });
}

export function getNavGroups(pages: LoadedPage[]): NavGroup[] {
  const bySlug = new Map(pages.map((page) => [page.slug, page]));
  return NAV_GROUPS.map((group) => ({
    label: group.label,
    pages: group.slugs
      .map((slug) => bySlug.get(slug))
      .filter((page): page is LoadedPage => page !== undefined),
  }));
}

export const TOP_NAV: Array<{ label: string; href: string; slugs: string[] }> = [
  { label: "Docs", href: "/", slugs: ["overview", "getting-started"] },
  {
    label: "Guides",
    href: "/cli/",
    slugs: ["cli", "vscode", "mcp", "ci"],
  },
  {
    label: "Reference",
    href: "/architecture/",
    slugs: [
      "architecture",
      "change-records",
      "project-state",
      "plugins",
      "ai",
    ],
  },
  {
    label: "Project",
    href: "/contributing/",
    slugs: [
      "contributing",
      "writing",
      "roadmap",
      "troubleshooting",
      "changelog",
    ],
  },
];

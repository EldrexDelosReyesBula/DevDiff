# AI access

This page covers two separate things:

1. **Machine-readable DevDiff documentation** for AI assistants, crawlers, and scripts.
2. **AI inside DevDiff** for analyzing changes. AI providers are optional and not implemented in this prerelease.

## Documentation endpoints

The documentation site is a static build. Every page is pre-rendered as HTML at a clean URL and is also published as Markdown.

| Endpoint | Format | Purpose |
| --- | --- | --- |
| `/llms.txt` | Markdown | Short index of every page with titles, Markdown URLs, and descriptions |
| `/llms-full.txt` | Markdown | Every documentation page and the changelog in one file |
| `/<slug>.md` | Markdown | Raw source of a single page, such as `/cli.md` or `/ai.md` |
| `/search-index.json` | JSON | Page metadata and plain-text sections used by site search |
| `/sitemap.xml` | XML | Canonical URLs for all pages |
| `/robots.txt` | Text | Crawl rules and sitemap location |

Page routes and raw Markdown paths:

| Page | HTML | Markdown |
| --- | --- | --- |
| Overview | `/` | `/overview.md` |
| Getting started | `/getting-started/` | `/getting-started.md` |
| CLI | `/cli/` | `/cli.md` |
| VS Code | `/vscode/` | `/vscode.md` |
| MCP | `/mcp/` | `/mcp.md` |
| CI | `/ci/` | `/ci.md` |
| Architecture | `/architecture/` | `/architecture.md` |
| Change records | `/change-records/` | `/change-records.md` |
| Project state | `/project-state/` | `/project-state.md` |
| Plugins | `/plugins/` | `/plugins.md` |
| AI access | `/ai/` | `/ai.md` |
| Contributing | `/contributing/` | `/contributing.md` |
| Writing standard | `/writing/` | `/writing.md` |
| Roadmap | `/roadmap/` | `/roadmap.md` |
| Troubleshooting | `/troubleshooting/` | `/troubleshooting.md` |
| Changelog | `/changelog/` | `/changelog.md` |

Each HTML page also:

- Declares its canonical URL and `<link rel="alternate" type="text/markdown">` source.
- Includes Open Graph and Twitter card metadata with an image.
- Embeds JSON-LD structured data (`WebSite` and `SoftwareApplication` on the overview, `TechArticle` on documentation pages).
- Renders page content, navigation, table of contents, and previous/next links in HTML without requiring JavaScript.
- Provides a **Copy page** button that copies the page's raw Markdown. The **Markdown** link opens the raw file.

### Fetching docs from a script

```bash
curl -s https://your-docs-host/llms.txt
curl -s https://your-docs-host/llms-full.txt
curl -s https://your-docs-host/cli.md
curl -s https://your-docs-host/search-index.json
```

Replace `https://your-docs-host` with the deployed documentation origin. When running locally with `pnpm docs:dev`, the default origin is `http://localhost:5173`.

### Suggested prompt for coding assistants

```text
Read /llms.txt first. Fetch the specific .md pages you need instead of the whole site.
Use /llms-full.txt only when you need every page at once.
Treat the Markdown as the source of truth for commands, options, schemas, and limits.
```

## MCP server

DevDiff ships a Model Context Protocol server over standard input and output. It lets MCP clients read project state and run staged, working-tree, or revision-range Git analysis on the project that is the server's working directory.

Tools:

- `devdiff_status` — validate local state, rebuild the snapshot, and return it.
- `devdiff_generate` — analyze Git changes, save new records to `.devdiff/`, and return a changelog preview. Does not write a changelog file.

Minimal VS Code MCP configuration (`.mcp.json` at the project root):

```json
{
  "mcpServers": {
    "devdiff": {
      "type": "stdio",
      "command": "node",
      "args": ["C:/path/to/DevDiff/apps/mcp/dist/stdio.js"]
    }
  }
}
```

If `@eldrex/mcp` is installed globally from npm, use `"command": "devdiff-mcp"` instead. The server uses `process.cwd()` as the target project, so configure the client to start it in the project you want to inspect. See [MCP server](./mcp.md) for tool arguments, response shapes, errors, and client setup.

## AI inside DevDiff

AI is optional in the DevDiff design. Code and structured metadata establish facts; AI is meant to interpret and communicate them. Every AI workflow must keep a deterministic fallback, explicit provider and model selection, explicit data scope, structured output validation, retries and timeouts, content-hash caching, and clear failure messages.

Current v2 status:

- **Deterministic analysis** reads Git status, content hashes, and file paths. It makes no network calls and needs no API keys.
- **Changelog generation and SemVer suggestions** are deterministic and use only stored change records.
- **No AI provider plugin exists yet.** There is no provider configuration, model routing, prompt system, or AI evidence producer in the v2 code.
- **The plugin runtime** is the intended extension point for future AI providers through the `ai` evidence kind, `analysis.classify`, `context.provide`, and related capabilities.

Legacy root-level `.devdiff.config.js` files from earlier versions are not read by the v2 core, CLI, VS Code extension, MCP server, or CI adapter. Do not configure AI there and expect v2 to use it.

See [Roadmap and status](./roadmap.md) for the planned order of work and [Plugins](./plugins.md) for capability and runtime rules that future providers must follow.

## Privacy summary

- Running `analyze`, `generate`, `status`, `sync`, `doctor`, `config`, `preview`, `release`, the VS Code extension, the MCP server, or the CI adapter makes no network requests. The only external process they start is `git`.
- Documentation search loads `/search-index.json` from the same site when you open search. The page still works without JavaScript except for interactive features such as search, theme toggle, and copy buttons.
- Data lives in `.devdiff/` in the project directory. Nothing is uploaded by DevDiff.

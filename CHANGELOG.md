# Changelog

All notable changes to DevDiff v2 are recorded here. Entries are grouped by version and use Keep a Changelog categories. The documentation Changelog page reads this file directly.

## 2.0

### Added

- Added TypeScript core contracts for change records, evidence, classifications, lifecycles, relationships, changelog entries, operations, errors, and plugin manifests.
- Added the operation registry and built-in operations: `project.init`, `project.doctor`, `project.config`, `state.rebuild`, `state.sync`, `state.merge`, `changelog.generate`, and `analysis.analyze`.
- Added append-only project state in `.devdiff/history/changes.jsonl` with a rebuildable `.devdiff/state.json` snapshot, record ID checks, content deduplication, and conflict reporting.
- Added conflict-marker validation for `.devdiff/config.json` and `.devdiff/changelog/drafts/*` before state is restored.
- Added the analysis pipeline with metadata, structure, context, and interpretation levels, per-step timeouts, cancellation checks, an in-memory cache, and analyzer failure isolation.
- Added deterministic classification from Git file status and `DeterministicAnalyzer` for metadata-based classification.
- Added changelog generation with Added, Changed, Deprecated, Removed, Fixed, and Security categories, noise and duplicate filtering, evidence references, and SemVer suggestions.
- Added the plugin runtime with manifest validation, trust-tier isolation rules, declared-capability checks, capability grants, disable and revoke operations, an audit log, and a sandbox hook.
- Added built-in Git source, text change analyzer, Markdown output, and JSON output plugins.
- Added the CLI commands `init`, `status`, `sync`, `doctor`, `analyze`, `generate`, `preview`, `release`, and `config`, with global `--json` output, staged, working-tree, and range modes, and exit code `1` on handled errors.
- Added JSON record input for `generate --input`, `preview`, and `release`, with schema validation and structured error output.
- Added the VS Code extension with a DevDiff sidebar, project state view, staged change analysis, change detail documents, changelog preview, state refresh, and commands `devdiff.status`, `devdiff.analyze`, `devdiff.generate`, `devdiff.sync`, and `devdiff.showChangeDetails`.
- Added the MCP stdio server with `devdiff_status` and `devdiff_generate` tools and process-level integration tests.
- Added the `@eldrex/ci` adapter with `runCi(projectRoot, core?)` for scripted state sync, staged analysis, and changelog output.
- Added tests for core operations, state storage, shared-state conflicts, changelog generation, analysis pipeline behavior, plugin runtime policy, Git source parsing, analyzers, outputs, CLI workflows, MCP tools, and the CI adapter.
- Added a static pre-rendered documentation site built with Vite, including clean page routes, a 404 page, light and dark themes, responsive navigation, client-side search over a lazy-loaded index, table-of-contents highlighting, and copy buttons.
- Added machine-readable documentation endpoints: `/llms.txt`, `/llms-full.txt`, per-page `/<slug>.md` Markdown files, `/search-index.json`, `/sitemap.xml`, and `/robots.txt`.
- Added page metadata for search and social sharing: canonical URLs, Markdown alternates, Open Graph and Twitter tags, a generated 1200x630 PNG card, and JSON-LD structured data.
- Added the documentation pages Overview, Getting started, CLI reference, VS Code extension, MCP server, CI integration, Architecture, Change records, Project state, Plugins, AI access, Contributing, Writing standard, Roadmap and status, Troubleshooting, and Changelog.
- Added `SECURITY.md`, `CODE_OF_CONDUCT.md`, and updated `README.md` and `CONTRIBUTING.md` for open-source contributors.
- Added a documentation type-check script and included `@eldrex/docs` in the workspace type-check command.
- Added official v2 logo assets at `docs/public/logo.svg`, `docs/public/logo.png`, `apps/vscode/media/icon.png`, and `docs/public/og.png`.
- Added VSIX packaging with `scripts/package-vsix.mjs` and `pnpm package:vsix`, plus extension manifest metadata for publisher `ebula`, name `devdiff`, icon, repository, license, README, and `.vscodeignore`.
- Added npm publish metadata, README files, LICENSE files, public `publishConfig`, package `files` lists, and CLI/MCP binary shebangs for `@eldrex/core`, `@eldrex/cli`, `@eldrex/mcp`, `@eldrex/ci`, `@eldrex/git-source`, `@eldrex/analyzers`, and `@eldrex/output-plugins`.
- Added `scripts/publish-npm.mjs` to publish the seven npm packages under the `next` dist-tag while leaving `latest` at `1.9.0`, with token loading from `NPM_TOKEN` and a dry-run mode.
- Added `scripts/publish-openvsx.mjs` to publish the built VSIX to Open VSX, reading `OPEN_VSX` or `OVSX_PAT` from the environment without printing token values.
- Added `.env.example` with local token variable names and comments only.
- Documented the rule that every meaningful v2 change updates `CHANGELOG.md` in the contributing guide and writing standard.
- Documented VSIX packaging, npm prerelease publishing, Open VSX publishing, and the single `## 2.0` changelog rule in the repository and docs site.

### Changed

- Changed CLI changelog generation to analyze Git changes, persist deduplicated records in project state, rebuild the snapshot, and generate entries from active records from the current analysis.
- Changed human-readable `generate` output to separate the changelog preview from the version suggestion with a blank line.
- Changed VS Code changelog previews to require a staged analysis first and to render categories, warnings, and diagnostics in an untitled Markdown document.
- Changed MCP `devdiff_generate` to save analyzed records to local project state before generating a preview.
- Changed the documentation build from a client-rendered SPA to build-time Markdown rendering with a small enhancement script for theme, navigation, search, copy actions, preview tabs, and table-of-contents tracking.
- Replaced the documentation hero (oversized SVG logo plate, rotated panels, floating callouts) with a text-first hero, terminal and change-record preview tabs, a three-step feature grid, and accurate status facts.
- Replaced the documentation logo assets and favicon with a compact brand mark and removed the unused large SVG files.
- Replaced inline documentation icons with Iconoir icons loaded from the installed `iconoir` package.
- Rewrote the documentation stylesheet with shared color tokens, light and dark themes, accessible focus states, table wrappers, code block styling, responsive breakpoints, mobile sidebar drawer, and print styles.
- Rewrote and expanded all documentation pages in plain language with real routes, accurate command output, schemas, limits, and links to source files.
- Updated the Vercel configuration for the static documentation output and added cache and security headers.
- Updated repository URLs in `package.json` to the canonical `DevDiff` casing.
- Updated the monorepo and core package descriptions to describe their functions in plain language.
- Documented the current limitations of shared state, plugin loading, analysis levels, AI providers, CI, and VS Code workflows in the roadmap and interface pages.
- Changed the documentation brand markup, sidebar brand, and favicon to use the official logo assets, and regenerated the 1200x630 Open Graph card.
- Changed version labels in the documentation site from `v2.0.0-alpha.0` to `v2.0` and replaced alpha wording with prerelease wording where it described status.
- Changed `CHANGELOG.md` to keep one `## 2.0` section for all v2 entries instead of using SemVer headings.
- Changed the VS Code extension build to bundle `@eldrex/*` packages into `dist/index.cjs` so the packaged extension has no runtime npm dependencies.
- Changed workspace filters, VS Code tasks, launch configuration, and docs references from `@eldrex/vscode` to the extension package name `devdiff`.
- Changed the release setup from Changesets to explicit VSIX, npm, and Open VSX scripts.
- Changed the VSIX ignore list to exclude `.turbo` logs and build maps.

### Fixed

- Fixed `project.config` registration so `devdiff config` works after `init` without running `doctor` first.
- Fixed `project.config` to report missing, unreadable, or invalid configuration as `state_invalid` errors with a fix instead of throwing generic errors.
- Fixed CLI handling of unreadable, invalid JSON, or schema-invalid input files for `generate`, `preview`, and `release` so the command prints a handled error, honors `--json`, and sets exit code `1`.
- Fixed documentation metadata so every page emits correct canonical, Markdown alternate, and structured data URLs.
- Fixed documentation brand and favicon links that referenced the removed `/favicon.svg` asset.

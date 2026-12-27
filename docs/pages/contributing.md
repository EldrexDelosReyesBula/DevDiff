# Contributing

DevDiff is open source under the [MIT License](https://github.com/EldrexDelosReyesBula/DevDiff/blob/main/LICENSE). Contributions are welcome: code, tests, documentation, bug reports, and design feedback.

## Requirements

- Node.js 20 or newer
- pnpm 9
- Git

## Set up the repository

```bash
git clone https://github.com/EldrexDelosReyesBula/DevDiff.git
cd DevDiff
pnpm install
pnpm build
```

## Workspace commands

| Command | Purpose |
| --- | --- |
| `pnpm build` | Build every package, app, and the docs site |
| `pnpm test` | Run Vitest suites for all packages and apps |
| `pnpm typecheck` | Run `tsc --noEmit` for all packages and apps |
| `pnpm lint` | Run Prettier checks for source and tests (`check` only; does not format) |
| `pnpm format` | Format the repository with Prettier |
| `pnpm docs:dev` | Serve the documentation site with hot reload |
| `pnpm docs:build` | Build the static documentation site into `docs/dist` |
| `pnpm docs:preview` | Preview the built documentation site |
| `pnpm mcp:start` | Start the built MCP server from the repository root |
| `pnpm package:vsix` | Build the extension and write `devdiff-<version>.vsix` |
| `pnpm publish:npm:dry-run` | Validate npm package contents without uploading |
| `pnpm publish:npm` | Publish `@eldrex/*` prereleases with the npm `next` tag |
| `pnpm publish:openvsx` | Publish the VSIX to Open VSX as `ebula.devdiff` |

Build or test one package while iterating:

```bash
pnpm --filter @eldrex/core build
pnpm --filter @eldrex/cli test
pnpm --filter devdiff build
pnpm --filter @eldrex/docs build
```

## Packaging and publishing

The v2 prerelease versions use `2.0.0-alpha.0`. npm packages publish under the `next` dist-tag so npm `latest` stays at `1.9.0`. The VS Code extension publishes to Open VSX as `ebula.devdiff`.

- Copy `.env.example` to `.env` for local tokens. It lists `NPM_TOKEN` and `OPEN_VSX`; `OVSX_PAT` is also accepted for Open VSX.
- `.env` is ignored by Git. Never commit tokens or paste token values into issues, pull requests, or logs.
- `pnpm package:vsix` builds `apps/vscode` and writes `devdiff-<version>.vsix` in the repository root. The VSIX bundles `@eldrex/*` into `dist/index.cjs` and has no runtime npm dependencies.
- `pnpm publish:npm:dry-run` checks package contents without uploading. `pnpm publish:npm --skip-build` reuses the existing build.
- `pnpm publish:openvsx` publishes the existing VSIX. Add `--skip-duplicate` to ignore a version that already exists on Open VSX.
- `pnpm release` runs build, VSIX packaging, npm publishing, and Open VSX publishing. Run it only when you intend to publish.
- No public npm or Open VSX publish has been performed from this repository yet.

## Before changing code

1. Read the [architecture page](./architecture.md). Keep core logic free of CLI, IDE, and external service dependencies.
2. Read the [writing standard](./writing.md). It applies to code comments, CLI output, errors, docs, and changelogs.
3. Add or update tests for behavior changes.
4. Update `CHANGELOG.md` for every meaningful v2 change. Use the entry format already in that file, write in past tense, and keep all v2 entries under the single `## 2.0` heading. Do not add new version headings.

## Pull requests

Include:

- The problem being solved
- The affected package or interface
- Tests run and their results
- Known limitations or follow-up work

Keep changes focused. Do not mix unrelated refactors with behavior changes.

## Adding or editing documentation pages

Documentation source lives in `docs/pages/*.md`. The site is a static multi-page app built by Vite at build time with no client-side Markdown parser.

- `docs/src/site.ts` is the page registry. It maps each slug to a title, description, group, Iconoir icon name, Markdown file, and repository path.
- `docs/src/markdown.ts` renders Markdown to HTML at build time with `marked` and `highlight.js`, adds heading anchors, builds the table of contents, and rewrites `./page.md` links to clean routes.
- `docs/src/templates.ts` renders the HTML shell, top bar, sidebar, table of contents, previous/next links, search dialog, and page metadata.
- `docs/src/client.ts` is the only client script. It handles the theme toggle, mobile navigation, search, copy buttons, table of contents highlighting, preview tabs, and redirects for old `/#slug` URLs.
- `docs/src/styles.css` contains the full theme, including light and dark modes and responsive layouts.
- `docs/build/plugin.ts` is the Vite plugin that renders pages during development and writes HTML, raw Markdown, `llms.txt`, `llms-full.txt`, `search-index.json`, `sitemap.xml`, and `robots.txt` on build.

To add a page:

1. Create `docs/pages/<slug>.md` starting with a level-1 heading.
2. Add an entry to `PAGE_META` in `docs/src/site.ts` and add the slug to a group in `NAV_GROUPS`.
3. Use an existing Iconoir icon name from `docs/node_modules/iconoir/icons/regular/` for the `icon` field.
4. Link to other pages with `./page.md` or a root path such as `/cli/`. The Markdown renderer rewrites known `./<slug>.md` links to their clean route.
5. Run `pnpm docs:dev` and check the page on desktop and mobile, in light and dark themes.
6. Run `pnpm docs:build` and confirm the new page, `/<slug>.md`, and search results work.

Keep prose factual and free of marketing language. Document real commands, schemas, limits, and errors.

### Icons

The documentation uses [Iconoir](https://iconoir.com/) (MIT). Icons are loaded from `docs/node_modules/iconoir/icons/regular/*.svg` by `docs/src/icons.ts` and inlined at build time. Use `icon("name")` in templates and Markdown-generated HTML instead of adding separate image or SVG assets. If a name does not exist, the build throws an error naming the missing icon.

## Code and tests

- Tests use Vitest. Place package tests under `tests/` beside `src/`.
- CLI tests call `createCli` with an injected `projectRoot` and `output` function.
- MCP tests start the built stdio server.
- CI tests call `runCi` against temporary repositories.
- Core tests cover operations, state, changelog, analysis, and plugin policy.

Run the full checks before opening a pull request:

```bash
pnpm test
pnpm typecheck
pnpm build
```

## Reporting bugs and security issues

- Report bugs and feature requests in [GitHub Issues](https://github.com/EldrexDelosReyesBula/DevDiff/issues). Include the command, expected result, actual output, and environment details.
- Report security vulnerabilities privately as described in [SECURITY.md](https://github.com/EldrexDelosReyesBula/DevDiff/blob/main/SECURITY.md). Do not open a public issue for a vulnerability.
- Participation is governed by the [Code of Conduct](https://github.com/EldrexDelosReyesBula/DevDiff/blob/main/CODE_OF_CONDUCT.md).

# Contributing

Contributions are welcome: code, tests, documentation, bug reports, and design feedback.

## Requirements

- Node.js 20 or newer
- pnpm 9
- Git

## Setup

```bash
git clone https://github.com/EldrexDelosReyesBula/DevDiff.git
cd DevDiff
pnpm install
pnpm build
```

## Workspace

| Path | Package | Role |
| --- | --- | --- |
| `packages/core` | `@eldrex/core` | Contracts, operations, state, analysis, changelog, plugin runtime |
| `apps/cli` | `@eldrex/cli` | Command-line interface |
| `apps/vscode` | `devdiff` | VS Code extension and VSIX package |
| `apps/mcp` | `@eldrex/mcp` | MCP stdio server |
| `apps/ci` | `@eldrex/ci` | CI adapter |
| `plugins/git` | `@eldrex/git-source` | Git change source |
| `plugins/analyzers` | `@eldrex/analyzers` | Text change analyzer |
| `plugins/outputs` | `@eldrex/output-plugins` | Markdown and JSON output plugins |
| `docs` | `@eldrex/docs` | Documentation site and Markdown pages |
| `legacy` | — | Preserved v1 source for reference |

## Commands

```bash
pnpm test            # Vitest suites for all packages and apps
pnpm typecheck       # tsc --noEmit for all packages, apps, and docs
pnpm build           # Build all packages, apps, and the docs site
pnpm lint            # Prettier checks (does not rewrite files)
pnpm format          # Format the repository with Prettier
pnpm docs:dev        # Docs development server
pnpm docs:build      # Build static docs into docs/dist
pnpm docs:preview    # Preview built docs
pnpm mcp:start       # Run built MCP server from the repository root
pnpm package:vsix    # Build and write devdiff-<version>.vsix to the repository root
```

## Packaging and publishing

The v2 packages use `2.0.0-alpha.0` prerelease versions. npm packages publish under the `next` dist-tag and leave `latest` on `1.9.0`. The VS Code extension publishes to Open VSX as `ebula.devdiff`.

```bash
pnpm package:vsix          # Build the extension and write the VSIX
pnpm publish:npm:dry-run   # Validate npm package contents without uploading
pnpm publish:npm           # Publish @eldrex/* packages with tag next
pnpm publish:openvsx       # Publish the VSIX to Open VSX
```

- Copy `.env.example` to `.env` for local tokens. The file names are `NPM_TOKEN` and `OPEN_VSX`; `OVSX_PAT` is also accepted for Open VSX.
- `.env` is ignored by Git. Never commit tokens or paste them into issues, pull requests, or logs.
- `pnpm publish:npm:dry-run` checks the package contents before publishing. Pass `--skip-build` to reuse an existing build.
- The VSIX bundles `@eldrex/*` into `apps/vscode/dist/index.cjs`, so it has no runtime npm dependencies. Install it with `code --install-extension devdiff-<version>.vsix` or **Install from VSIX...** in the Extensions view.
- `pnpm release` runs the build, VSIX packaging, npm publishing, and Open VSX publishing. Run it only when you intend to publish.

Build or test one package while iterating:

```bash
pnpm --filter @eldrex/core test
pnpm --filter @eldrex/cli build
pnpm --filter @eldrex/docs build
```

## Before changing code

1. Read the [architecture page](./docs/pages/architecture.md). Keep core logic independent from CLI, IDE, and external service code.
2. Read the [writing standard](./docs/pages/writing.md). It applies to code comments, CLI output, error messages, documentation, and changelogs.
3. Add or update tests for behavior changes.
4. Update [`CHANGELOG.md`](./CHANGELOG.md) for every meaningful v2 change. Keep all v2 entries under the single `## 2.0` heading and do not add new version headings. Write completed changes in past tense, one entry per meaningful change.
5. Run `pnpm test`, `pnpm typecheck`, and `pnpm build` before opening a pull request.

## Documentation changes

Documentation pages live in `docs/pages/*.md` and are registered in `docs/src/site.ts`. The site is built at build time by `docs/build/plugin.ts`; the only client script is `docs/src/client.ts`.

- Use plain language and real commands. Do not add marketing copy.
- Link to other pages with `./page.md`; the renderer rewrites known pages to clean routes.
- Use [Iconoir](https://iconoir.com) icons by name. Icons are loaded from `docs/node_modules/iconoir/icons/regular/` by `docs/src/icons.ts`.
- To add a page, create the Markdown file, add an entry to `PAGE_META` and `NAV_GROUPS` in `docs/src/site.ts`, then run `pnpm docs:dev` and `pnpm docs:build`.
- Check desktop and mobile layouts in light and dark themes.

The Changelog page reads `CHANGELOG.md` from the repository root, so updates to that file update both the page and `/changelog.md` on the next build. Keep the version heading at `## 2.0` for v2 entries.

## Pull requests

Include:

- The problem being solved
- The affected package or interface
- Tests run and their results
- Known limitations or follow-up work

Keep changes focused. Do not mix unrelated refactors with behavior changes.

## Reporting issues

- Report bugs and request features in [GitHub Issues](https://github.com/EldrexDelosReyesBula/DevDiff/issues). Include the command, expected result, actual output, and environment details.
- Report security vulnerabilities privately as described in [SECURITY.md](./SECURITY.md).
- Participation is governed by the [Code of Conduct](./CODE_OF_CONDUCT.md).

## License

By contributing, you agree that your contributions are licensed under the [MIT License](./LICENSE).

# DevDiff

DevDiff tracks, understands, and documents software changes.

It provides:

- Change records with evidence
- Deterministic change analysis
- Changelog generation and validation
- SemVer suggestions
- Project state that can travel with a Git repository
- CLI, CI, MCP, and VS Code workflows
- Optional plugins and permission-controlled capabilities

## Start with the core

DevDiff Core works without Git or AI.

Git reads the source changes. An analyzer classifies them. The changelog engine creates traceable entries. Output plugins render the result.

This separation keeps interfaces consistent and prevents external services from becoming requirements for the core.

## Use the CLI

```bash
pnpm --filter @eldrex/cli build
node apps/cli/dist/index.js init
node apps/cli/dist/index.js status
node apps/cli/dist/index.js analyze --working
```

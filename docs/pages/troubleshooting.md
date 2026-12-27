# Troubleshooting

## CLI says a command is missing

Build the workspace before running compiled entry points:

```bash
pnpm install
pnpm build
```

Run CLI commands from the repository root with `node apps/cli/dist/index.js`.

## Git analysis returns no changes

The default analysis mode reads staged changes. Stage a change or select a different mode:

```bash
node apps/cli/dist/index.js analyze --working
node apps/cli/dist/index.js analyze --range "HEAD~3..HEAD"
```

The range must name revisions that exist in the current repository.

## VS Code shows no changes

Confirm that the intended repository is open and contains staged changes. The extension currently analyzes staged changes only. Open **View → Output** and inspect the Extension Host log if a command reports an error.

If the development extension does not appear, build it and start the `Run DevDiff extension` launch configuration from the DevDiff repository:

```bash
pnpm --filter @eldrex/vscode build
```

## MCP server does not start

Build the MCP entry point:

```bash
pnpm --filter @eldrex/mcp build
```

Confirm that the MCP client starts `apps/mcp/dist/stdio.js` and sets its working directory to the target Git project. The server reports diagnostics to stderr; stdout is reserved for MCP protocol messages.

## State warnings or invalid records

Run the CLI doctor command and inspect `.devdiff/`:

```bash
node apps/cli/dist/index.js doctor
node apps/cli/dist/index.js status
```

Do not edit append-only history to silence a warning. Preserve a copy of the state directory before attempting recovery.

## Build or type-check failures

Check the required Node.js and pnpm versions, install dependencies, and rerun the failing package command:

```bash
node --version
pnpm --version
pnpm install
pnpm --filter @eldrex/core typecheck
```

Use the error message to identify the affected package. Avoid deleting project state or lockfiles as a first troubleshooting step.

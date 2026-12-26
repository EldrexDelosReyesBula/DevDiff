# Getting started

## Requirements

- Node.js 20 or newer
- pnpm 9
- Git for repository change analysis

## Install

```bash
pnpm install
```

## Build

```bash
pnpm build
```

## Run the CLI

```bash
node apps/cli/dist/index.js init
node apps/cli/dist/index.js status
node apps/cli/dist/index.js analyze --working
node apps/cli/dist/index.js doctor
```

## Initialize project state

```bash
node apps/cli/dist/index.js init
```

This creates `.devdiff/config.json` and initializes the local history directory.

Use `--sharing` only after reviewing the project-state rules:

```bash
node apps/cli/dist/index.js init --sharing
```

## Run the VS Code extension

Open the repository in VS Code and press F5 to launch the Extension Development Host. The DevDiff view can analyze staged changes, show change details, preview a changelog, and refresh local project state.

The changelog preview opens as an untitled Markdown document. It does not write to the project.

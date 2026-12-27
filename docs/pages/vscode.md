# VS Code extension

The DevDiff extension adds a sidebar for reviewing staged Git changes, inspecting saved project state, and previewing a changelog. It calls the shared DevDiff core.

## Requirements

- VS Code 1.85 or newer
- Git
- A Git repository opened as the first VS Code workspace folder

Building from source also needs Node.js 20 or newer and pnpm 9.

## Install from a VSIX

Package the extension from the repository root:

```bash
pnpm install
pnpm package:vsix
```

This builds the extension and writes `devdiff-<version>.vsix` to the repository root. The bundle includes the workspace packages in `dist/index.cjs`, so the VSIX has no runtime npm dependencies.

Install the package in VS Code:

```bash
code --install-extension devdiff-<version>.vsix
```

In VS Code, you can also open the Extensions view, select **Views and More Actions** (`...`), choose **Install from VSIX...**, and select the file.

## Build and run from source

```bash
pnpm install
pnpm --filter devdiff build
```

Open this repository in VS Code and press F5. The `Run DevDiff extension` launch configuration starts an Extension Development Host with the built extension. The pre-launch task builds `apps/vscode`.

## Use the extension

Open the DevDiff icon in the Activity Bar. The extension contributes one view: **Changes** (`devdiff.changes`).

The view contains:

- **Project state** — saved record count from `.devdiff/state.json`. Select it to refresh state.
- **Staged changes (N)** — results from the most recent analysis in this editor session.

### Analyze staged changes

Select the play icon in the view title, or run `DevDiff: Analyze Changes` from the Command Palette.

- The extension analyzes staged changes only (`git diff --cached`).
- Results stay in memory for the current editor session. Analysis does not save records to `.devdiff/`.
- Each changed file appears as a tree item with its classification kind as the description.
- Select a change to open a plain-text **Change details** document beside the editor. It shows the summary, classification, significance, source, lifecycle, and evidence.

### Generate a changelog preview

Analyze staged changes first. Then select the file icon in the view title, or run `DevDiff: Generate Changelog`.

If no staged analysis exists in the current session, the extension shows:

```text
DevDiff: Analyze staged changes before generating a preview.
```

Otherwise, it opens an untitled Markdown document beside the editor with:

- Version bump and reason
- Entries grouped by changelog category
- Warnings and diagnostics when present

The preview is not saved to disk. Once you close the untitled document, the content is gone.

### Refresh project state

Select the refresh icon in the view title, or run `DevDiff: Sync State` or `DevDiff: Show Status`.

Both run the `state.sync` operation:

1. Check `.devdiff/config.json` and `.devdiff/changelog/drafts/*` for conflict markers.
2. Rebuild `.devdiff/state.json` from `.devdiff/history/changes.jsonl`.
3. Update the **Project state** item with the number of saved records.

If the snapshot contains invalid records or warnings, the extension shows a warning message. Details are available in the **Project state** tooltip.

Selecting **Project state** runs `DevDiff: Show Status`, which reports the loaded record count or warning count.

## Commands

| Command | ID | Action |
| --- | --- | --- |
| `DevDiff: Show Status` | `devdiff.status` | Validate shared state, rebuild snapshot, report count |
| `DevDiff: Analyze Changes` | `devdiff.analyze` | Analyze staged Git changes |
| `DevDiff: Generate Changelog` | `devdiff.generate` | Preview a changelog from the latest analysis |
| `DevDiff: Sync State` | `devdiff.sync` | Refresh state and warnings |
| Show Change Details | `devdiff.showChangeDetails` | Open details for a selected change |

The view title also shows buttons for analyze, generate, and sync.

## Project folder behavior

The extension uses the first workspace folder as `projectRoot`. If no folder is open, it falls back to the extension host process working directory.

Open the target Git repository as the first workspace folder. If you open the DevDiff repository itself, the extension reads that repository's `.devdiff/` state.

## Publishing

The extension manifest uses publisher `ebula` and name `devdiff` (`ebula.devdiff` on Open VSX). Publish the built VSIX with:

```bash
pnpm package:vsix
pnpm publish:openvsx
```

`pnpm publish:openvsx` reads the Open VSX token from `OPEN_VSX` or `OVSX_PAT` in the environment or local `.env` file. No public extension listing has been published yet.

## Report a problem

Open **View → Output** and select the relevant extension host log. Check that:

- The correct repository is the first workspace folder.
- Staged changes exist.
- `apps/vscode/dist` was built before launching the Extension Development Host, or the VSIX was rebuilt and reinstalled after the latest change.

## Current limitations

- Staged changes only. Working-tree and revision-range analysis are available through the CLI and MCP server.
- Analysis results are not persisted until you run `generate` through the CLI or `devdiff_generate` through MCP.
- No file watcher. Run analysis again after changing staged files.
- No extension settings or contributed configuration schema yet.
- No public VS Code Marketplace or Open VSX listing yet. The extension installs from a local VSIX.
- The extension does not write changelog files.

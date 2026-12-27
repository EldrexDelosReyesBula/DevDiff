# VS Code

The DevDiff extension provides a sidebar for analyzing staged Git changes and reviewing project state. It uses the shared DevDiff core.

## Requirements

- VS Code 1.85 or newer
- Node.js 20 or newer
- A Git repository opened as the VS Code workspace

## Run from this repository

Install dependencies and build the extension:

```bash
pnpm install
pnpm --filter @eldrex/vscode build
```

Open this repository in VS Code and press F5. The `Run DevDiff extension` launch configuration builds the extension and starts an Extension Development Host.

## Use the extension

Open the DevDiff icon in the Activity Bar, then use the **Changes** view:

1. Select **Analyze staged changes** to inspect the Git index.
2. Select a change to view its summary, classification, lifecycle, and evidence.
3. Select **Generate changelog** to open an untitled Markdown preview.
4. Select **Refresh project state** to load and validate `.devdiff/` records.

The preview does not write a changelog file. The extension currently analyzes staged changes only.

Commands are also available from the Command Palette:

- `DevDiff: Show Status`
- `DevDiff: Analyze Changes`
- `DevDiff: Generate Changelog`
- `DevDiff: Sync State`

## Report a problem

Open **View → Output** and select the relevant extension host log. Check that the correct project folder is open and that staged changes exist before running analysis.

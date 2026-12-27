# DevDiff for VS Code

DevDiff reads staged Git changes, records evidence under `.devdiff/`, and previews changelog entries from active change records. The extension adds a **DevDiff** sidebar with the **Changes** view.

## Requirements

- VS Code 1.85 or newer
- Git
- A Git repository opened as the first workspace folder

## Install

### From a VSIX package

Open the Extensions view, select **Views and More Actions** (`...`), and choose **Install from VSIX...**. Select the `devdiff-<version>.vsix` file.

From a terminal:

```bash
code --install-extension devdiff-<version>.vsix
```

### From source

```bash
git clone https://github.com/EldrexDelosReyesBula/DevDiff.git
cd DevDiff
pnpm install
pnpm --filter devdiff build
```

Open the repository in VS Code and run the **Run DevDiff extension** launch configuration. It starts an Extension Development Host with the built extension.

## Use

Open the DevDiff icon in the Activity Bar.

- **Project state** shows the number of saved records in `.devdiff/state.json`. Select it or run `DevDiff: Show Status` to validate state and rebuild the snapshot.
- **Staged changes (N)** shows the results of the most recent staged analysis in the current editor session. Select a change to open its details.
- Run `DevDiff: Analyze Changes` to analyze staged Git changes (`git diff --cached`).
- Run `DevDiff: Generate Changelog` after analysis to open a Markdown preview beside the editor.
- Run `DevDiff: Sync State` to refresh project state.

The extension reads the first workspace folder as the project root.

## Limitations

- Staged changes only. Use the CLI or MCP server for working-tree and revision-range analysis.
- Analysis results stay in memory until you save them with the CLI `generate` command or MCP `devdiff_generate` tool.
- No file watcher. Run analysis again after changing staged files.
- Changelog previews are not saved to disk.

## Documentation

- [VS Code extension guide](https://github.com/EldrexDelosReyesBula/DevDiff/blob/main/docs/pages/vscode.md)
- [Project documentation](https://github.com/EldrexDelosReyesBula/DevDiff#readme)
- [Report an issue](https://github.com/EldrexDelosReyesBula/DevDiff/issues)

## License

MIT. See [LICENSE](https://github.com/EldrexDelosReyesBula/DevDiff/blob/main/LICENSE).

# CLI reference

The CLI is the primary interface for local analysis, state management, and changelog generation.

## Invocation

When a v2 prerelease is published, install the CLI globally from npm with the `next` tag:

```bash
npm install --global @eldrex/cli@next
devdiff <command> [options]
```

To run the built entry point from a repository checkout:

```bash
pnpm install
pnpm build
node apps/cli/dist/index.js <command> [options]
```

The package exposes a `devdiff` binary in `apps/cli/package.json`, so a local or global install can call `devdiff` instead of the full path.

Global option:

| Option | Effect |
| --- | --- |
| `--json` | Print machine-readable JSON for command results and errors |

## Commands

| Command | Reads | Writes | Purpose |
| --- | --- | --- | --- |
| `init` | nothing | `.devdiff/config.json`, `.devdiff/history/` | Initialize project state |
| `status` | `.devdiff/` | `.devdiff/state.json` | Validate shared files, rebuild state, show counts |
| `sync` | `.devdiff/history/changes.jsonl` | `.devdiff/state.json` | Rebuild the derived state snapshot |
| `doctor` | `.devdiff/` | nothing | Check project state presence |
| `analyze` | Git | nothing | Analyze Git changes and print JSON |
| `generate` | Git or JSON file | optional `.devdiff/` writes | Analyze changes and print a changelog preview |
| `preview` | JSON file | nothing | Print a changelog preview from JSON records |
| `release` | JSON file | nothing | Print a version suggestion from JSON records |
| `config` | `.devdiff/config.json` | nothing | Print project configuration |

## `init`

```bash
node apps/cli/dist/index.js init [--sharing] [--json]
```

Creates `.devdiff/config.json` and `.devdiff/history/`. The `--sharing` flag sets `sharing.enabled` to `true`; the default is `false`.

`init` does not delete existing history and does not create a changelog draft. Re-running `init` rewrites `config.json` with the new sharing value.

Human output:

```text
DevDiff project state initialized.
```

JSON output:

```json
{
  "initialized": true,
  "projectRoot": "/absolute/path/to/project",
  "sharingEnabled": false
}
```

## `status`

```bash
node apps/cli/dist/index.js status [--json]
```

Calls the `state.sync` operation. It checks `.devdiff/config.json` and files in `.devdiff/changelog/drafts/` for unresolved conflict markers, then rebuilds `.devdiff/state.json` from history.

Human output:

```text
Records: 3
Active records: 2
Invalid records: 0
Warnings: 0
```

JSON output is the full `ChangeStateSnapshot`:

```json
{
  "schemaVersion": 1,
  "generatedAt": "2026-12-27T10:00:00.000Z",
  "records": [],
  "activeRecordIds": [],
  "invalidRecords": [],
  "warnings": []
}
```

If a conflict marker is found, the command fails with `state_conflict`, prints the file path and fix, and sets exit code `1`.

## `sync`

```bash
node apps/cli/dist/index.js sync [--json]
```

Calls `state.rebuild`. It loads `.devdiff/history/changes.jsonl`, skips invalid or conflicting lines with warnings, and writes `.devdiff/state.json`.

Unlike `status`, `sync` does not check mutable files for conflict markers. Use `status` or the VS Code/MCP status calls when you need conflict validation.

Human output:

```text
State restored. 3 record(s) loaded.
```

JSON output is the full `ChangeStateSnapshot`.

## `doctor`

```bash
node apps/cli/dist/index.js doctor [--json]
```

Checks whether `.devdiff/` exists and whether `.devdiff/history/changes.jsonl` exists.

Human output:

```text
OK .devdiff exists.
OK Change history exists.
```

If the directory is missing, the first line reports `FAIL Run devdiff init.`. If history does not exist, the second line reports `OK Change history is empty.`.

JSON output:

```json
{
  "ok": true,
  "checks": [
    { "name": "project_state", "ok": true, "message": ".devdiff exists." },
    { "name": "change_history", "ok": true, "message": "Change history exists." }
  ]
}
```

## `analyze`

```bash
node apps/cli/dist/index.js analyze [--working | --range <range>] [--json]
```

Analyzes Git changes with the `analysis.analyze` operation. It always prints JSON, whether or not `--json` is passed. It does not write project state.

| Option | Git command used |
| --- | --- |
| none | `git diff --cached --name-status` (staged changes) |
| `--working` | `git diff --name-status` (working tree) |
| `--range <range>` | `git diff --name-status <range>` |

Output shape:

```json
{
  "records": [],
  "warnings": [],
  "diagnostics": [],
  "cacheHits": 0
}
```

Each changed file becomes one change record. See [Change records](./change-records.md).

## `generate`

```bash
node apps/cli/dist/index.js generate [options] [--json]
```

Options:

| Option | Description |
| --- | --- |
| `-i, --input <file>` | Read an array of change records from a JSON file instead of Git |
| `--working` | Analyze the working tree instead of staged changes |
| `--range <range>` | Analyze a Git revision range |

`--input` cannot be combined with `--working` or `--range`. `--working` and `--range` cannot be combined with each other. Invalid combinations print an error and set exit code `1`.

### Git mode

When no `--input` is given, `generate`:

1. Runs `analysis.analyze` for staged, working, or range changes.
2. Merges records into `.devdiff/history/changes.jsonl` with `state.merge`.
3. Rebuilds `.devdiff/state.json`.
4. Keeps only records from this analysis that are still active.
5. Runs `changelog.generate` on those records.

Human output can include:

```text
# Changelog

### Added

- Added src/feature.ts

Version bump: minor (A feature change was recorded.)
State: 1 record(s) added, 0 duplicate(s).
```

It may also print `Warning: ...`, `Diagnostic: ...`, or `Invalid history record at line N: ...` lines.

If persistence reports conflicts or invalid records, the command prints an error and exits with code `1`.

JSON output from Git mode:

```json
{
  "analysis": {
    "recordsAnalyzed": 1,
    "warnings": [],
    "diagnostics": [],
    "cacheHits": 0
  },
  "persistence": {
    "added": 1,
    "duplicates": 0,
    "conflicts": 0,
    "invalid": 0,
    "warnings": []
  },
  "state": {
    "records": 1,
    "activeRecords": 1,
    "invalidRecords": 0,
    "warnings": []
  },
  "changelog": {
    "entries": [],
    "versionBump": "minor",
    "versionReason": "A feature change was recorded.",
    "warnings": [],
    "diagnostics": []
  }
}
```

If no records were analyzed, `persistence` and `state` are `null`.

### JSON input mode

```bash
node apps/cli/dist/index.js generate --input ./records.json
```

Reads a JSON array of change records, validates it against the record schema, and runs `changelog.generate`. This mode does not read or write `.devdiff/`.

JSON output in this mode is the `ChangelogEngineResult` object directly:

```json
{
  "entries": [],
  "versionBump": "minor",
  "versionReason": "A feature change was recorded.",
  "warnings": [],
  "diagnostics": []
}
```

## `preview`

```bash
node apps/cli/dist/index.js preview -i <file> [--json]
```

Reads a JSON array of change records and runs `changelog.generate`. The input file is required.

- Without `--json`, prints the Markdown changelog.
- With `--json`, prints the full `ChangelogEngineResult`.

`preview` does not write project state.

## `release`

```bash
node apps/cli/dist/index.js release -i <file> [--json]
```

Reads a JSON array of change records and runs `changelog.generate`.

- Without `--json`, prints `<bump>: <reason>`, for example `minor: A feature change was recorded.`
- With `--json`, prints the full `ChangelogEngineResult`.

`release` prints a suggestion only. It does not change package versions, write files, or create tags.

## `config`

```bash
node apps/cli/dist/index.js config
```

Prints the parsed `.devdiff/config.json` as JSON. The command does not need `doctor` to run first.

```json
{
  "schemaVersion": 1,
  "sharing": {
    "enabled": false
  }
}
```

If the file is missing or invalid, the command fails with `state_invalid` and prints a fix.

## Output and errors

Human error output prints the message and, when available, a fix on the next line. Errors set exit code `1`.

JSON error output uses one of these shapes:

```json
{
  "error": {
    "code": "invalid_input",
    "message": "The operation input is invalid.",
    "retryable": false,
    "fix": "Correct the input and try again.",
    "details": {}
  }
}
```

```json
{
  "error": {
    "message": "Could not save all analyzed changes to project state.",
    "persistence": {
      "added": 0,
      "duplicates": 0,
      "conflicts": 1,
      "invalid": 0,
      "warnings": []
    }
  }
}
```

Error codes come from the core:

| Code | Meaning |
| --- | --- |
| `invalid_input` | Operation input or JSON record file failed validation |
| `operation_not_found` | Core operation is not registered |
| `operation_failed` | Git, file, or analysis operation failed |
| `plugin_denied` | Plugin registration, capability, or permission was denied |
| `plugin_failed` | Plugin activation or execution failed |
| `state_invalid` | Project files or history could not be read or validated |
| `state_conflict` | Mutable shared state contains conflict markers |
| `internal` | Unexpected error |

## Exit codes

| Code | Meaning |
| --- | --- |
| `0` | Command completed |
| `1` | Handled operation error, invalid option combination, or unreadable input file |

## Limitations

- `analyze` always prints JSON.
- `config` always prints JSON.
- There is no watch mode, shell completion, `recap`, or `explain` command in this prerelease.
- Changelog output is a preview. No command edits `CHANGELOG.md` or creates a Git commit or tag.
- Plugin runtime is available in the core library but is not loaded by the CLI yet.

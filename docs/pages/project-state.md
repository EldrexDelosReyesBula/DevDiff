# Project state

DevDiff stores project state under `.devdiff/` at the project root. State is local by default. Sharing is opt-in.

## Files

```text
.devdiff/
  config.json
  history/
    changes.jsonl
  state.json
  changelog/
    drafts/        (optional; created by other tools or future features)
```

| Path | Role | Written by |
| --- | --- | --- |
| `.devdiff/config.json` | Project settings | `init` |
| `.devdiff/history/changes.jsonl` | Append-only change history; source of truth | `generate` (Git mode), `state.merge` |
| `.devdiff/state.json` | Derived snapshot rebuilt from history | `status`, `sync`, `generate` (Git mode), `state.rebuild` |
| `.devdiff/changelog/drafts/*` | Optional mutable draft files | Not written by current commands; checked for conflicts |

## `config.json`

`init` writes:

```json
{
  "schemaVersion": 1,
  "sharing": {
    "enabled": false
  }
}
```

`init --sharing` sets `sharing.enabled` to `true`. Re-running `init` rewrites `config.json` with the sharing value you pass and leaves history in place.

`config` reads and validates this file through the `project.config` operation. A missing file, invalid JSON, or schema mismatch fails with `state_invalid` and includes a fix.

The `sharing.enabled` flag records your intent. Current commands do not change their file behavior based on it; DevDiff never stages, commits, or pushes `.devdiff/`. Whether the directory travels with the project depends on your normal Git workflow.

## Shared state rules

Sharing is opt-in because `.devdiff/` can contain project paths, change summaries, and classifications.

If you commit `.devdiff/`, follow these rules:

- Commit `config.json` and `history/changes.jsonl`.
- `state.json` is derived and can be rebuilt. Committing it is optional and may create needless merge conflicts.
- Do not put credentials, API keys, machine-specific paths, caches, logs, or temporary files in `.devdiff/`.
- DevDiff never commits or pushes state for you.

## `history/changes.jsonl`

History is newline-delimited JSON. Each non-empty line is one [change record](./change-records.md).

Reading history:

- Blank lines are skipped.
- A line that is not valid JSON or fails the schema is skipped and recorded in `invalidRecords` with its line number, reason, and raw line.
- Duplicate IDs with identical content are dropped. Content comparison ignores record `timestamp` and evidence `observedAt`.
- Duplicate IDs with different content are recorded as invalid with reason `Record ID <id> has conflicting content.`

If the history file does not exist, loading returns an empty history with no errors. That is why an uninitialized project can still run `status` and `sync`; both create `.devdiff/state.json` from empty history.

### Appending records

`state.merge` (used by `generate` in Git mode and by MCP `devdiff_generate`) appends new records:

| Result | Meaning |
| --- | --- |
| `added` | New records appended to `changes.jsonl` |
| `duplicates` | Records with an existing ID and identical content; not appended |
| `conflicts` | Records with an existing ID and different content; not appended |
| `invalid` | Input records that fail schema validation; not appended |
| `warnings` | Human-readable summaries for invalid and conflicting records |

If `conflicts` or `invalid` is greater than zero, the CLI and MCP server report an error and do not generate entries from that run.

## `state.json`

`state.json` is a snapshot rebuilt from history:

```json
{
  "schemaVersion": 1,
  "generatedAt": "2026-12-27T10:00:00.000Z",
  "records": [],
  "activeRecordIds": [],
  "invalidRecords": [
    { "line": 4, "reason": "Unexpected token...", "raw": "..." }
  ],
  "warnings": ["1 invalid change history record(s) were skipped."]
}
```

A record is inactive when:

- Its `lifecycle` is `reverted`, `superseded`, or `excluded`, or
- It is listed in another record's `relationships.reverts` or `relationships.supersedes`.

`activeRecordIds` lists every other record ID in history order. `records` includes all valid records, active or not.

`state.json` is always reproducible from `changes.jsonl`. Delete it and run `sync` or `status` to rebuild it.

## `status` vs `sync`

| Command | Operation | Validates conflict markers | Rebuilds `state.json` |
| --- | --- | --- | --- |
| `status` | `state.sync` | Yes: `.devdiff/config.json` and files in `.devdiff/changelog/drafts/` | Yes |
| `sync` | `state.rebuild` | No | Yes |

Conflict validation checks for `<<<<<<<`, `=======`, and `>>>>>>>` in mutable files. A match fails with `state_conflict`, names the file, and gives the fix: edit the file, remove the conflict markers, and try again. DevDiff does not use last-writer-wins or automatic merging for mutable files.

`state.sync` also runs in the VS Code status and sync commands, the MCP `devdiff_status` tool, and the first step of the CI adapter.

## Conflict recovery

1. Open the file named in the error. It is usually `.devdiff/config.json` or a file in `.devdiff/changelog/drafts/`.
2. Resolve the Git conflict markers and keep the content you want.
3. Run `node apps/cli/dist/index.js status` to confirm the files validate and the snapshot rebuilds.
4. If the error persists, check file permissions. Read failures return `state_invalid` with a retryable flag.

## Damaged history

A damaged JSONL line does not block analysis. `status` and `sync` report it in `invalidRecords` and `warnings`. Fix or remove the damaged line only when you can identify what it should have been. Preserve a copy of `.devdiff/` before editing history.

Do not delete history to silence warnings unless you accept that earlier change records will be lost. `invalidRecords` keeps the raw text of each skipped line inside `state.json` until the next rebuild.

## Future shared layout

The rebuild plan defines a broader shared layout with session records, project context, changelog drafts, and release state. Only the files listed above are implemented in this prerelease. See [Roadmap](./roadmap.md).

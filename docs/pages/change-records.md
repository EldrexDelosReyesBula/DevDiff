# Change records

A change record is the unit of evidence in DevDiff. Each record describes one change from a source, carries supporting evidence, and may include a classification and summary.

Records are stored as one JSON object per line in `.devdiff/history/changes.jsonl`. The JSON input commands (`generate --input`, `preview`, and `release`) expect a JSON array of records that match this schema.

## Schema

`changeRecordSchema` defines these fields:

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `schemaVersion` | `1` | Yes | Literal version number |
| `id` | string | Yes | Non-empty stable identifier |
| `source` | Source reference | Yes | Where the change came from |
| `timestamp` | ISO 8601 datetime | Yes | When the record was created |
| `contentHash` | string | Yes | Hash of the change content |
| `lifecycle` | string enum | Yes | Current lifecycle state |
| `evidence` | Evidence array | Yes | May be empty |
| `relationships` | Relationships object | No | Defaults to empty arrays |
| `classification` | Classification object | No | Drives changelog category |
| `summary` | string | No | Non-empty when present; becomes the changelog title |
| `metadata` | object | No | Defaults to `{}` |

### Source reference

```json
{
  "kind": "git",
  "id": "git",
  "uri": "optional string"
}
```

`kind` is one of `git`, `filesystem`, `agent`, `ci`, `plugin`, or `manual`. `id` is a non-empty string. `uri` is optional.

### Evidence

Each evidence item has:

| Field | Type | Notes |
| --- | --- | --- |
| `kind` | string enum | `metadata`, `structure`, `context`, or `ai` |
| `source` | string | Non-empty source name |
| `contentHash` | string | Hash associated with the evidence |
| `observedAt` | ISO 8601 datetime | When the evidence was observed |
| `data` | any | Evidence payload; shape depends on kind and source |

The Git source writes one `metadata` evidence item per changed file. Text analysis can add `structure` evidence, and future AI analysis can add `ai` evidence.

### Relationships

```json
{
  "related": [],
  "reverts": [],
  "supersedes": []
}
```

Each list contains record IDs. A record ID in another record's `reverts` or `supersedes` list is treated as inactive when the snapshot is rebuilt.

### Classification

```json
{
  "kind": "feature",
  "significance": "low"
}
```

`kind` is one of: `feature`, `fix`, `refactor`, `documentation`, `dependency`, `security`, `configuration`, `removed`, `deprecated`, `other`.

`significance` is one of: `none`, `low`, `medium`, `high`, `breaking`.

### Lifecycles

`lifecycle` is one of: `captured`, `analyzed`, `drafted`, `reviewed`, `released`, `excluded`, `reverted`, `superseded`.

A record is inactive when its lifecycle is `reverted`, `superseded`, or `excluded`, or when another record lists its ID in `relationships.reverts` or `relationships.supersedes`. All other records are active.

## Example record

This record matches the output of `analyze` for an added file:

```json
{
  "schemaVersion": 1,
  "id": "git:sha256:9f2c...:src/feature.ts",
  "source": { "kind": "git", "id": "git" },
  "timestamp": "2026-12-27T10:00:00.000Z",
  "contentHash": "sha256:9f2c...",
  "lifecycle": "captured",
  "evidence": [
    {
      "kind": "metadata",
      "source": "git",
      "contentHash": "sha256:9f2c...",
      "observedAt": "2026-12-27T10:00:00.000Z",
      "data": { "path": "src/feature.ts", "status": "A" }
    }
  ],
  "relationships": { "related": [], "reverts": [], "supersedes": [] },
  "classification": { "kind": "feature", "significance": "low" },
  "summary": "Added src/feature.ts",
  "metadata": { "changeKind": "feature", "changeSignificance": "low" }
}
```

## Git source records

`GitSource` creates one record per changed path reported by `git diff --name-status`.

- **ID**: `git:<contentHash>:<path>`, using the path after a rename.
- **Content hash**: `sha256:` plus the SHA-256 hex digest of the UTF-8 diff for that file.
- **Evidence data**: `{ path, oldPath?, status }`. `status` is Git's name-status value, such as `A`, `M`, `D`, `R100`, or `C100`. `oldPath` is included for renames and copies.
- **Summary**: `Added <path>`, `Removed <path>`, or `Changed <path>`.
- **Metadata**: `changeKind` and `changeSignificance`.

Initial classification comes from the first character of the Git status:

| Status starts with | Classification kind | Significance | Changelog category |
| --- | --- | --- | --- |
| `A` | `feature` | `low` | Added |
| `D` | `removed` | `medium` | Removed |
| Anything else | `other` | `low` | Changed |

This is file-level and deterministic. The Git source does not inspect code semantics. A modified file is classified as `other` and appears under Changed even when the edit fixes a bug or adds a feature. The [Roadmap](./roadmap.md) lists deeper analyzers as future work.

## Analyzer updates

The analysis pipeline starts with a source record and applies analyzers in level order. An analyzer returns an update object that can contain `evidence`, `relationships`, `classification`, `summary`, or `metadata`.

- `evidence` and each `relationships` list are appended to existing values.
- `metadata` is merged by key.
- `classification` and `summary` replace existing values.

`TextChangeAnalyzer` (level `structure`) reads the first `metadata` evidence item's `status` and returns the same status-based classification as the Git source. It returns an empty update when no status is found.

`DeterministicAnalyzer` (level `metadata`) reads `metadata.changeKind` and `metadata.changeSignificance` and returns them as classification when both are valid.

## How records become changelog entries

The changelog engine applies these rules to each record:

1. A record without `classification`, with `classification.significance: none`, with `metadata.noise: true`, or without `summary` is skipped with a warning.
2. A repeated record ID is skipped with a warning.
3. A repeated `contentHash` is skipped with a warning.
4. The classification kind maps to a category: `feature` → Added, `fix` → Fixed, `security` → Security, `removed` → Removed, `deprecated` → Deprecated. `refactor`, `documentation`, `dependency`, `configuration`, and `other` → Changed.
5. The entry uses the record summary as its title, `changelog:<record id>` as its ID, the record's evidence references, and lifecycle `drafted`.

SemVer suggestions consider the same meaningful records:

- Any record with `significance: breaking` → `major`
- Otherwise any record with `kind: feature` → `minor`
- Otherwise → `patch`
- No meaningful records → `none`

## Validation and merging

The state store validates every line of `changes.jsonl`:

- Blank lines are ignored.
- A line that is not valid JSON becomes an invalid record entry with its line number and reason.
- A line that fails the schema becomes an invalid record entry with its line number, reason, and raw text.
- Duplicate IDs with identical content (ignoring record `timestamp` and evidence `observedAt`) are dropped silently.
- Duplicate IDs with different content are recorded as invalid with the reason `Record ID <id> has conflicting content.`

When new records are merged, records with identical content to an existing record are counted as duplicates. Records with an existing ID and different content are counted as conflicts and are not appended. New IDs are appended to `changes.jsonl`.

## Using records with the CLI

`generate --input <file>`, `preview --input <file>`, and `release --input <file>` read a JSON array of change records. The file must parse as JSON and every element must match the schema; otherwise the command fails with `invalid_input` and sets exit code `1`.

```json
[
  {
    "schemaVersion": 1,
    "id": "manual:change-001",
    "source": { "kind": "manual", "id": "hand-written" },
    "timestamp": "2026-12-27T10:00:00.000Z",
    "contentHash": "sha256:example",
    "lifecycle": "captured",
    "evidence": [
      {
        "kind": "metadata",
        "source": "manual",
        "contentHash": "sha256:example",
        "observedAt": "2026-12-27T10:00:00.000Z",
        "data": {}
      }
    ],
    "classification": { "kind": "fix", "significance": "medium" },
    "summary": "Fixed session expiration during account switching"
  }
]
```

Preview it with:

```bash
node apps/cli/dist/index.js preview --input records.json
```

See [CLI reference](./cli.md) for output formats and exit codes.

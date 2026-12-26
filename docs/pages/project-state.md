# Project state

DevDiff state is stored under `.devdiff/`.

## Default behavior

Project state is local-only by default.

Sharing is opt-in because state can contain project structure and change summaries.

## Shared state

When sharing is enabled, DevDiff uses a project-level `.devdiff/` directory on the same Git branch as the project.

```text
.devdiff/
  config.json
  history/
    changes.jsonl
    sessions.jsonl
  context/
  changelog/
    drafts/
  state.json
```

JSONL history is the source of truth. `state.json` is a derived snapshot and can be rebuilt.

## Not shared

Shared state does not contain:

- Credentials
- API keys
- Machine-specific paths
- Cache files
- Temporary files
- Local logs

## Sync behavior

`devdiff sync` restores and validates state. It does not commit or push changes.

Mutable configuration and changelog drafts with conflict markers are not accepted until the conflict is resolved.

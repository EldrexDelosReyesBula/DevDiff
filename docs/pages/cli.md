# CLI

The CLI is the primary developer interface.

## Commands

| Command    | Responsibility                                                  |
| ---------- | --------------------------------------------------------------- |
| `init`     | Initialize local project state                                  |
| `status`   | Show project and change state                                   |
| `analyze`  | Analyze current Git changes                                     |
| `generate` | Analyze Git changes, save state, and generate changelog entries |
| `preview`  | Preview changelog entries                                       |
| `release`  | Show a release suggestion                                       |
| `sync`     | Restore and validate shared state                               |
| `config`   | Read project configuration                                      |
| `doctor`   | Check project state                                             |

## Output

Use `--json` for machine-readable output:

```bash
node apps/cli/dist/index.js status --json
```

## Analysis modes

```bash
node apps/cli/dist/index.js analyze --working
node apps/cli/dist/index.js analyze --range "HEAD~3..HEAD"
```

Running `analyze` without a mode analyzes staged changes.

## Generate from Git

Running `generate` analyzes staged changes, saves records to `.devdiff`, and generates changelog entries from active records in that change set.

```bash
node apps/cli/dist/index.js generate
node apps/cli/dist/index.js generate --working
node apps/cli/dist/index.js generate --range "HEAD~3..HEAD"
```

Use `--input <file>` to generate from JSON change records instead. The JSON input mode does not write to project state.

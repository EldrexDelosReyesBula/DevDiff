# CLI

The CLI is the primary developer interface.

## Commands

| Command    | Responsibility                               |
| ---------- | -------------------------------------------- |
| `init`     | Initialize local project state               |
| `status`   | Show project and change state                |
| `analyze`  | Analyze current Git changes                  |
| `generate` | Generate changelog entries from JSON records |
| `preview`  | Preview changelog entries                    |
| `release`  | Show a release suggestion                    |
| `sync`     | Restore and validate shared state            |
| `config`   | Read project configuration                   |
| `doctor`   | Check project state                          |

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

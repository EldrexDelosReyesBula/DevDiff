# Contributing

## Requirements

- Node.js 20 or newer
- pnpm 9

## Before changing code

1. Read the [architecture documentation](./docs/pages/architecture.md).
2. Keep core logic independent from CLI, IDE, and external services.
3. Add tests for behavior changes.
4. Keep user-facing text factual and concise.
5. Update `CHANGELOG.md` for every meaningful v2 change.

## Commands

```bash
pnpm install
pnpm test
pnpm typecheck
pnpm build
pnpm lint
```

## Pull requests

Include:

- The problem being solved
- The affected package or interface
- Tests run
- Known limitations

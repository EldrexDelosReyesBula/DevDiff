# Plugins

Plugins extend DevDiff without changing core logic.

## Plugin types

- Git source
- Language analyzer
- AI provider
- Output format
- Storage provider
- Integration
- Automation

## Permission model

Plugins declare capabilities and permission scopes.

Examples:

- `diff.read`
- `files.read`
- `context.provide`
- `analysis.classify`
- `changelog.write`
- `output.export`
- `network.request`
- `process.execute`

The core denies undeclared or ungranted capabilities.

## Runtime policy

Built-in and explicitly trusted plugins may use the in-process runtime.

Community, custom, and unverified plugins require process isolation or a WASM sandbox.

Plugin runtime operations are audited and plugin permissions can be revoked.

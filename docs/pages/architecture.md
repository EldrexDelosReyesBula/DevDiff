# Architecture

DevDiff uses one core engine with thin interfaces and optional plugins.

## Core boundaries

The core owns:

- Change records and evidence
- Change grouping and classification
- Project context and change memory
- Changelog lifecycle
- SemVer suggestions
- State validation and migrations
- Operations, errors, events, cancellation, and diagnostics
- Plugin contracts and permission enforcement

The core does not own Git, AI providers, IDE behavior, output formats, storage services, or automation services.

## Interfaces

CLI, CI, MCP, and VS Code call the same core operations.

Interfaces may:

- Parse arguments
- Render output
- Manage interface lifecycle
- Ask for user consent

Interfaces must not:

- Duplicate changelog logic
- Duplicate change classification
- Duplicate state merge logic
- Replace core errors with generic messages

## Processing levels

| Level          | Purpose                                  |
| -------------- | ---------------------------------------- |
| Metadata       | Names, paths, status, and size           |
| Structure      | Syntax, symbols, imports, and signatures |
| Context        | Relationships, modules, and dependencies |
| Interpretation | Meaning and changelog wording            |

Use the lowest level that resolves the change.

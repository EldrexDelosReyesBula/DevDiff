# DevDiff

DevDiff tracks changes from Git, keeps their evidence in structured records, and generates changelog entries for review.

## Workflow

1. **Analyze** staged, working-tree, or revision-range changes.
2. **Record** change summaries, classifications, and source evidence in `.devdiff/`.
3. **Review** generated changelog entries before using them in a release.

Generation creates a preview; it does not automatically write or publish a changelog.

## Choose an interface

- [CLI](#cli) for local analysis, state management, and changelog generation.
- [VS Code](#vs-code) for staged-change review in the editor.
- [MCP](#mcp) to expose project status and change analysis to an MCP client.

Each interface uses the shared core. Git analysis works without an AI provider.

## Project state

DevDiff stores project state under `.devdiff/`. State stays local unless sharing is enabled. Shared history is append-only; derived snapshots can be rebuilt. DevDiff does not commit or push state for you.

See [project state](#project-state) for storage details and recovery guidance.

## Start here

Install the prerequisites and run the first CLI workflow in [Getting started](#getting-started). For system boundaries, see [Architecture](#architecture).

# Writing standard

This standard applies to documentation, changelogs, CLI output, error messages, code comments, pull requests, and plugin manifests.

The rule in one sentence: write plain language with precise meaning and no fluff, and let the work speak for itself.

## Core rules

1. **Be concise.** Use the fewest words that keep the meaning. Remove repetition and filler.
2. **Use plain language.** Prefer familiar words. Explain a technical term only when it is needed.
3. **Be direct.** Say what something does. Avoid vague introductions, hedging, and indirect phrasing.
4. **Be factual.** Do not exaggerate, invent benefits, or claim something works without evidence.
5. **Use standard terminology.** Follow established names and conventions. Do not invent words for familiar concepts.
6. **Write for understanding.** Assume the reader is capable but does not already know the context.
7. **Do not market.** No self-praise, promotional claims, or unnecessary adjectives.

## Avoid marketing language

| Avoid | Write instead |
| --- | --- |
| Revolutionary plugin ecosystem | Plugin system |
| Seamlessly integrates | Integrates |
| Powerful change intelligence | Change analysis |
| Unlock your workflow | Automate your workflow |
| Lightning-fast performance | State measured performance |
| Cutting-edge AI | Name the model or capability |
| Effortlessly configure | Explain how to configure it |
| Best-in-class security | Describe the actual protections |
| Next-generation architecture | Describe the architecture |

No marketing copy in README files, guides, CLI help, comments, error messages, changelogs, plugin descriptions, examples, or release notes.

## Documentation

Documentation should help someone complete a task, understand a system, or solve a problem.

Prefer:

- Short sentences
- Common words
- Active voice
- Clear headings
- Examples that work
- Steps in the right order
- Accurate descriptions
- Explicit requirements
- Known limitations

Avoid:

- Long introductions and unnecessary background
- Dense paragraphs
- Unexplained abbreviations or excessive jargon
- Repeating the same information
- Decorative writing and unnecessary disclaimers
- Clever names that hide meaning

A page should answer the questions that apply to it:

- What is this?
- What does it do?
- When should I use it?
- How do I use it?
- What does it require?
- What happens when it fails?

### Documentation quality gate

Check every documentation change:

- Is it accurate?
- Is it easy to understand on the first read?
- Can any words or sentences be removed?
- Are standard terms used?
- Are examples correct and runnable?
- Are requirements and limitations stated?
- Is anything repeated unnecessarily?
- Does it avoid marketing language?
- Does it match the actual implementation?

## Standard terminology

Use the established term from the language, operating system, protocol, or tool. Do not invent product-specific replacements.

| Use | Not |
| --- | --- |
| Plugin | Extension module, power unit, addon core |
| Configuration | Behavior profile, control blueprint |
| Permission | Trust token, access badge |
| Provider | Intelligence source |
| Cache | Memory vault |
| Event | Pulse, signal moment |
| API | Bridge interface |
| CLI | Command cockpit |
| Workspace | Development universe |
| Log | Activity story |
| Release | Ship event |

Follow existing conventions for file names, directory structure, CLI commands, API methods, configuration keys, environment variables, plugin identifiers, error codes, log levels, versioning, protocols, and documentation structure.

- **Versioning**: SemVer for package versions; the v2 changelog keeps a single `## 2.0` heading
- **Changelogs**: Keep a Changelog categories
- **Commits**: Conventional Commits where adopted or configured
- **CLI**: standard flags, options, and exit codes
- **Plugins**: explicit manifests and versioned contracts

## Code comments

Comments explain why, not what. Do not narrate obvious code.

```ts
// Bad: restates the code
// Loop through all files
for (const file of files) {
  // Check if file is changed
  if (file.changed) {
    // Add file to list
    changed.push(file);
  }
}

// Good: explains a decision
// Ignore generated files; they add noise to changelogs.
if (isGenerated(file)) continue;
```

- Do not explain obvious operations or restate the code.
- Explain non-obvious decisions, workarounds, and constraints.
- Explain why something is intentionally not done.
- Keep comments accurate when code changes and remove outdated comments.
- Do not use comments as essays or add a comment for every function.
- Maintain comments like code.

## Changelog writing

Changelog entries describe the change, not the process of discovering or implementing it.

| Avoid | Use |
| --- | --- |
| It seems the developer modified the authentication flow. | Added two-factor authentication. |
| This change appears to improve performance. | Reduced startup time when opening large workspaces. |
| AI has updated multiple files to implement a new feature. | Added workspace export. |
| Several changes were made to fix an issue. | Fixed session expiration during account switching. |

Rules:

- Write completed changes in the past tense.
- Start with the result.
- Be specific.
- Use one entry per meaningful change.
- Avoid implementation details unless they help developers.
- Avoid mentioning files unless the changelog is technical.
- Never fabricate user impact.
- Do not use uncertain language unless the evidence is uncertain.
- Do not add an entry when nothing meaningful changed.

DevDiff groups entries under Keep a Changelog categories: Added, Changed, Deprecated, Removed, Fixed, Security.

### Required update

Every meaningful v2 change must update `CHANGELOG.md`. The documentation Changelog page reads that file directly, so the two cannot drift apart.

DevDiff v2 keeps all entries under a single `## 2.0` heading. Add new entries to the existing Added, Changed, Deprecated, Removed, Fixed, or Security categories. Do not create new version headings such as `2.0.0-alpha.1` or `2.0.1` for v2 changes. Package versions can use prerelease SemVer while the changelog stays at `2.0`.

## CLI, UI, and error messages

Use the same principles in the product interface.

| Avoid | Use |
| --- | --- |
| Oops! Something went wrong while attempting to seamlessly initialize your project workspace. | Could not initialize the project. |
| It appears that your selected AI provider may not currently be available. | AI provider unavailable. |
| Your configuration is missing some important information required for optimal functionality. | Missing configuration: model. |

Error messages should state:

- What failed
- Why, when known
- How to fix it, when possible

DevDiff errors use a stable code, a factual message, and an optional `fix` line. For example:

```text
Could not read project configuration: /project/.devdiff/config.json
Run devdiff init to create .devdiff/config.json, or restore the file.
```

Do not hide the actual error behind friendly but meaningless language.

CLI output rules in this repository:

- Human output is plain text, one fact per line.
- `--json` prints machine-readable JSON for results and errors.
- Errors set exit code `1`.
- Warnings and diagnostics are labeled `Warning:` or `Diagnostic:`.
- Commands do not print progress decorations or color codes.

## API and SDK documentation

- Use standard API and programming terms.
- Document parameters and return types.
- Include realistic examples.
- State required permissions.
- Document errors and limitations.
- Keep examples runnable.
- Do not repeat type definitions when a link is enough.
- Avoid vague descriptions such as "handles data intelligently".

For example, a reference section lists parameters in a table, shows the return shape, names each error code, and ends with current limitations.

## Review checklist for any user-facing text

- Accurate to the implementation
- Plain language, no filler
- No marketing or hype
- Standard terminology
- Actionable error text
- Requirements and limits stated
- Examples tested

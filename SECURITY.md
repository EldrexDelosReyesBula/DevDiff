# Security Policy

## Supported versions

DevDiff is a prerelease. Security fixes are made on the `main` branch for the latest pre-release version. Older pre-release versions are not maintained.

| Version | Supported |
| --- | --- |
| `2.0.0-alpha.x` | Yes, latest pre-release on `main` |
| Older or v1 code | No |

## Reporting a vulnerability

Do not open a public GitHub issue for a security vulnerability.

Report it privately through GitHub Security Advisories:

<https://github.com/EldrexDelosReyesBula/DevDiff/security/advisories/new>

If private reporting is unavailable, email the maintainer at <eldrexdelosreyesbula@gmail.com> with `DevDiff security` in the subject.

Include as much of the following as you can:

- Affected package, app, version, or commit
- Environment (operating system, Node.js version, pnpm version, Git version)
- Steps to reproduce
- Impact and what an attacker could do
- A proof of concept or relevant logs, with secrets removed
- Any suggested fix or mitigation

Do not include real credentials, private repository contents, or other sensitive data in a report.

## Scope

DevDiff runs locally and does not operate a hosted service or collect telemetry. In scope for this policy:

- Plugin runtime policy bypasses, including undeclared capabilities, missing grants, trust-tier isolation rules, and sandbox routing
- Command injection or argument injection in Git, CLI, MCP, CI, or VS Code adapters
- Path traversal or arbitrary file read or write through project state, JSON record input, or documentation build
- State corruption, silent history loss, or credential leakage into `.devdiff/` or generated output
- Cross-site scripting or content injection in the documentation site
- Dependency vulnerabilities that affect shipped code

Out of scope:

- Issues that require a malicious local user with the same filesystem or process privileges as the user running DevDiff, unless they cross a documented boundary
- Vulnerabilities in Git, Node.js, VS Code, MCP clients, or other third-party software without a DevDiff-specific impact
- Findings from automated scanners without a demonstrated impact
- The `legacy/` directory, which is preserved v1 source for reference and is not part of the v2 build or runtime

## What to expect

Reports are reviewed on a best-effort basis. The maintainer aims to acknowledge a report within a few days, confirm the impact, prepare a fix, and credit the reporter in the advisory unless you ask to remain anonymous. Timelines depend on severity and maintainer availability; this prerelease does not offer a paid support or response guarantee.

## Safe harbor

Good-faith security research that follows this policy, avoids privacy violations and data destruction, and gives the maintainer reasonable time to fix the issue before public disclosure will not be pursued or reported by the maintainer.

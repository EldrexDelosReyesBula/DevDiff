# CI integration

`@eldrex/ci` is a small script adapter around the DevDiff core. It runs staged-change analysis and returns the records and changelog result for your CI script to handle.

## Install and build

When a v2 prerelease is published, install the adapter from npm with the `next` tag:

```bash
npm install @eldrex/ci@next
```

To work from a checkout, build the package:

```bash
pnpm --filter @eldrex/ci build
```

The package builds to `apps/ci/dist/index.js` with type declarations.

## API

```ts
import { runCi } from "@eldrex/ci";

const result = await runCi(projectRoot, core?);
```

### Parameters

| Parameter | Type | Default | Description |
| --- | --- | --- | --- |
| `projectRoot` | `string` | required | Absolute path to the Git repository |
| `core` | `DevDiffCore` | core with Git source and text analyzer | Optional custom core instance |

### Return value

```ts
interface CiRunResult {
  ok: boolean;
  records: unknown[];
  changelog: unknown;
  errors: string[];
}
```

## What `runCi` does

1. Runs `state.sync` with a request ID of `ci-<timestamp>`. This validates conflict markers in mutable state and rebuilds `.devdiff/state.json`.
2. Runs `analysis.analyze` for staged changes only (`mode: "staged"`).
3. Runs `changelog.generate` on the analyzed records.
4. Returns all errors collected along the way.

`runCi` does not:

- Stage files or run `git add`
- Merge analyzed records into `.devdiff/history/changes.jsonl`
- Write a changelog file
- Commit, tag, or push
- Support working-tree or revision-range analysis

If `state.sync` fails, `runCi` records the error and still attempts staged analysis. If staged analysis fails, it returns immediately with `ok: false`, `records: []`, `changelog: null`, and the errors collected.

If `changelog.generate` fails, `changelog` is `null` and `ok` is `false`.

## Example CI script

Save the script as `ci-changelog.mjs` in a project that has `@eldrex/ci` installed and run it after building the package:

```js
import { runCi } from "@eldrex/ci";

const result = await runCi(process.cwd());

if (!result.ok) {
  console.error("DevDiff CI failed:");
  for (const error of result.errors) {
    console.error(`- ${error}`);
  }
  process.exit(1);
}

console.log(
  `Analyzed ${result.records.length} staged change(s). Suggested bump: ${result.changelog.versionBump}`,
);
console.log(JSON.stringify(result.changelog, null, 2));
```

From a workspace checkout you can instead import from `./apps/ci/dist/index.js`.

Run it with:

```bash
node ci-changelog.mjs
```

In CI, the checkout must contain staged changes before this script runs. A plain checkout of a commit has no staged changes, so analysis usually returns an empty result. To analyze a commit range in CI today, use the CLI with `--range` instead:

```bash
node apps/cli/dist/index.js analyze --range "origin/main..HEAD"
```

## Current limitations

- No GitHub Actions workflow, GitLab template, or other packaged CI configuration.
- No public npm release yet; use the built workspace path or wait for a published `next` prerelease.
- Analysis is staged-only.
- Records are not saved to `.devdiff/` by `runCi`.
- `@eldrex/ci` is not included in the CLI binary.

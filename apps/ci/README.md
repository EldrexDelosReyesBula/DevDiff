# @eldrex/ci

CI script adapter for DevDiff. It syncs project state, analyzes staged changes, and returns changelog output from one function call.

## Install

DevDiff 2.0 prereleases use the npm `next` tag:

```bash
npm install @eldrex/ci@next
```

## Use

```ts
import { runCi } from "@eldrex/ci";

const result = await runCi(process.cwd());
console.log(result.changelog);
```

See the [CI integration guide](https://github.com/EldrexDelosReyesBula/DevDiff/blob/main/docs/pages/ci.md) for the return shape and limitations.

## Requirements

- Node.js 20 or newer
- A Git repository with staged changes

## License

MIT.

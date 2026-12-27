# @eldrex/core

Core architecture contracts and operations for DevDiff. The package contains the change record schemas, state store, analysis pipeline, changelog engine, error model, and plugin runtime.

## Install

DevDiff 2.0 prereleases use the npm `next` tag:

```bash
npm install @eldrex/core@next
```

## Use

```ts
import { createDevDiffCore } from "@eldrex/core";

const core = createDevDiffCore();
const result = await core.execute(
  "state.sync",
  {},
  { projectRoot: process.cwd(), requestId: "example-1" },
);
if (!result.ok) throw new Error(result.error.message);
console.log(result.value);
```

## Documentation

- [Architecture](https://github.com/EldrexDelosReyesBula/DevDiff/blob/main/docs/pages/architecture.md)
- [Change records](https://github.com/EldrexDelosReyesBula/DevDiff/blob/main/docs/pages/change-records.md)
- [Project state](https://github.com/EldrexDelosReyesBula/DevDiff/blob/main/docs/pages/project-state.md)
- [Plugins](https://github.com/EldrexDelosReyesBula/DevDiff/blob/main/docs/pages/plugins.md)

## License

MIT.

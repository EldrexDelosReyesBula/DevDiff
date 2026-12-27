# @eldrex/git-source

Git change source plugin for DevDiff. It reads staged, working-tree, and revision-range changes with Git.

## Install

DevDiff 2.0 prereleases use the npm `next` tag:

```bash
npm install @eldrex/git-source@next
```

## Use

```ts
import { GitSource } from "@eldrex/git-source";

const source = new GitSource();
```

The plugin is used by `@eldrex/cli`, `@eldrex/mcp`, `@eldrex/ci`, and the VS Code extension. See the [architecture page](https://github.com/EldrexDelosReyesBula/DevDiff/blob/main/docs/pages/architecture.md) for plugin boundaries.

## Requirements

- Node.js 20 or newer
- Git

## License

MIT.

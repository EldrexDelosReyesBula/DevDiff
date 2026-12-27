# @eldrex/analyzers

Text change analyzer plugin for DevDiff. It classifies file changes deterministically from Git status and metadata.

## Install

DevDiff 2.0 prereleases use the npm `next` tag:

```bash
npm install @eldrex/analyzers@next
```

## Use

```ts
import { TextChangeAnalyzer } from "@eldrex/analyzers";

const analyzer = new TextChangeAnalyzer();
```

See the [plugins page](https://github.com/EldrexDelosReyesBula/DevDiff/blob/main/docs/pages/plugins.md) for analysis levels and current limits.

## License

MIT.

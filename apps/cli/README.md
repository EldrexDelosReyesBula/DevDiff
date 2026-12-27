# @eldrex/cli

Command-line interface for DevDiff. It analyzes Git changes, stores evidence in `.devdiff/`, and generates changelog previews and entries.

## Install

DevDiff 2.0 prereleases use the npm `next` tag:

```bash
npm install --global @eldrex/cli@next
```

## Use

Run commands from the root of a Git repository:

```bash
devdiff init
devdiff status
devdiff analyze
devdiff generate
devdiff doctor
```

Add `--json` to any command for machine-readable results and errors. See the [CLI reference](https://github.com/EldrexDelosReyesBula/DevDiff/blob/main/docs/pages/cli.md) for commands, options, and output formats.

## Requirements

- Node.js 20 or newer
- Git

## License

MIT.

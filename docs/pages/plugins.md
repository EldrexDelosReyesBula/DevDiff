# Plugins

DevDiff defines a plugin manifest, a capability-based permission model, a runtime, and an audit log. Plugins extend DevDiff without changing core logic.

In this prerelease the runtime lives in `@eldrex/core` and the repository ships built-in plugins. The CLI and other interfaces use the Git source and analyzers directly; external plugin discovery, loading, and packaging are not implemented yet.

## Built-in plugins

| Manifest ID | Class | Trust tier | Runtime | Declared capabilities |
| --- | --- | --- | --- | --- |
| `devdiff.git` | `GitSourcePlugin` | `built-in` | `in-process` | `diff.read`, `workspace.read` |
| `devdiff.text-analyzer` | `TextChangeAnalyzer` | `built-in` | `in-process` | `analysis.classify` |
| `devdiff.markdown-output` | `MarkdownOutputPlugin` | `built-in` | `in-process` | `output.export` |
| `devdiff.json-output` | `JsonOutputPlugin` | `built-in` | `in-process` | `output.export` |

Built-in manifests use version `2.0.0`, `schemaVersion: 1`, and `permissions: {}`.

- **Git source** reads staged, working-tree, or range changes. Its `workspace.read` capability returns `{ projectRoot }`; other capability calls read an `AnalysisSourceInput`.
- **Text change analyzer** classifies a record from its Git status evidence and only supports `analysis.classify`.
- **Markdown output** renders a `ChangelogEngineResult` as a Markdown changelog, or `No changelog entries.` when there are none.
- **JSON output** returns `JSON.stringify(input, null, 2)`.

## Plugin types

The design supports these plugin categories:

- Source (Git, filesystem, agents, other inputs)
- Analyzer (language and change analysis)
- AI provider (optional interpretation)
- Output format
- Storage
- Integration
- Automation

The current TypeScript contracts cover source, analyzer, and output use cases through `AnalysisSource`, `AnalysisAnalyzer`, and `Plugin`.

## Manifest

`pluginManifestSchema` validates manifests with Zod:

| Field | Rules |
| --- | --- |
| `schemaVersion` | Must be `1` |
| `id` | Must match `^[a-z0-9][a-z0-9._-]*$` |
| `name` | Non-empty string |
| `version` | SemVer pattern such as `1.0.0` or `2.0.0-alpha.0` |
| `trustTier` | `built-in`, `trusted`, `community`, or `unverified` |
| `runtime` | `in-process`, `isolated`, or `wasm` |
| `capabilities` | Array of at least one capability |
| `permissions` | Optional filesystem, network, shell, and workspace blocks |

Example manifest:

```json
{
  "schemaVersion": 1,
  "id": "example.analyzer",
  "name": "Example analyzer",
  "version": "1.0.0",
  "trustTier": "community",
  "runtime": "isolated",
  "capabilities": ["analysis.classify"],
  "permissions": {
    "filesystem": {
      "scope": "project",
      "paths": []
    }
  }
}
```

### Permissions blocks

| Block | Fields |
| --- | --- |
| `filesystem` | `scope`: `none`, `project`, or `specific`; `paths`: string array (default `[]`) |
| `network` | `scope`: `none` or `approved`; `domains`: string array (default `[]`) |
| `shell` | `scope`: `none` or `approved`; `executables`: string array (default `[]`) |
| `workspace` | `scope`: `none` or `project`; `projectIds`: string array (default `[]`) |

Each block is optional and defaults are applied when the block is present. The manifest schema validates these blocks, but the current runtime does not enforce path, domain, executable, or project allowlists. Access decisions are made per capability. Scope enforcement is planned.

## Capabilities

| Capability | Intended use |
| --- | --- |
| `diff.read` | Read diffs from a change source |
| `files.read` | Read project files |
| `context.provide` | Supply project context |
| `analysis.classify` | Classify or update change records |
| `changelog.write` | Produce changelog entries or drafts |
| `version.suggest` | Suggest version bumps |
| `output.export` | Export formatted output |
| `network.request` | Make network requests |
| `process.execute` | Start processes |
| `workspace.read` | Read workspace metadata |

## Runtime behavior

`PluginRuntime` accepts an optional `PermissionPolicy` and `PluginSandbox`. The default policy is `InMemoryPermissionPolicy`, which denies every capability until granted.

### Registration

`register(plugin)` fails with `plugin_denied` when:

- The manifest is invalid. `details` contains the flattened validation issues.
- The plugin ID is already registered.
- The trust tier is `community` or `unverified` and the runtime is `in-process`. Fix: use an isolated or WASM runtime.
- The trust tier is `community` or `unverified` and no sandbox is configured. Fix: configure a sandbox before activation.

Built-in and trusted plugins may use the in-process runtime.

### Activation and execution

- `activate(pluginId, context)` calls the plugin's `activate` method and marks it active. Failure becomes `plugin_failed` with the original error as the cause.
- `execute(pluginId, capability, input, context)` requires the plugin to be registered and active, the capability to be declared in the manifest, and a grant from the permission policy. Otherwise it returns `plugin_denied` and records a `denied` audit entry.
- For `community` and `unverified` plugins, execution is routed through the configured sandbox's `execute` method. Other plugins run in-process.
- A thrown `DevDiffError` is rethrown unchanged. Other errors become `plugin_failed`. Each execution records an audit entry with outcome `allowed` or `failed`.

### Grants, disable, and revoke

- `grant(pluginId, capability)` requires a registered plugin that declared the capability, then grants it in the policy.
- `disable(pluginId)` calls `deactivate` when the plugin is active and clears its active state.
- `revoke(pluginId)` removes all grants for the plugin and disables it.
- You can also revoke a single capability through the permission policy directly.

### Audit log

`getAuditLog()` returns a copy of the audit entries. Each entry contains:

| Field | Value |
| --- | --- |
| `timestamp` | ISO 8601 time of the attempt or grant |
| `pluginId` | Plugin manifest ID |
| `capability` | Capability involved |
| `outcome` | `allowed`, `denied`, or `failed` |
| `reason` | Present for denied attempts, such as `Plugin is inactive.`, `Capability is not declared.`, or `Permission was not granted.` |

## TypeScript contracts

A plugin implements:

```ts
interface Plugin {
  manifest: PluginManifest;
  activate(context: PluginContext): Promise<void>;
  execute(
    capability: PluginCapability,
    input: unknown,
    context: PluginContext,
  ): Promise<unknown>;
  deactivate(): Promise<void>;
}
```

`PluginContext` contains `projectRoot` and `requestId`.

A sandbox implements:

```ts
interface PluginSandbox {
  execute(
    plugin: Plugin,
    capability: PluginCapability,
    input: unknown,
    context: PluginContext,
  ): Promise<unknown>;
}
```

A custom permission policy implements `grant`, `revoke`, and `isAllowed`.

## Minimal example

```ts
import {
  PluginRuntime,
  type Plugin,
  type PluginManifest,
} from "@eldrex/core";

const manifest: PluginManifest = {
  schemaVersion: 1,
  id: "example.classifier",
  name: "Example classifier",
  version: "1.0.0",
  trustTier: "trusted",
  runtime: "in-process",
  capabilities: ["analysis.classify"],
  permissions: {},
};

const plugin: Plugin = {
  manifest,
  async activate() {},
  async execute(capability, input, context) {
    if (capability !== "analysis.classify") {
      throw new Error(`Unsupported capability: ${capability}`);
    }
    return { recordId: context.requestId, input };
  },
  async deactivate() {},
};

const runtime = new PluginRuntime();
runtime.register(plugin);
await runtime.activate(manifest.id, {
  projectRoot: process.cwd(),
  requestId: "example-1",
});
runtime.grant(manifest.id, "analysis.classify");
const output = await runtime.execute(
  manifest.id,
  "analysis.classify",
  { status: "A" },
  { projectRoot: process.cwd(), requestId: "example-1" },
);
```

## Current limitations

- External plugins cannot be installed, discovered, or loaded by the CLI yet.
- Trust tiers are declared in the manifest; there is no signature or registry verification.
- Permission scope allowlists are validated but not enforced.
- There are no plugin resource limits beyond the analysis pipeline timeout, and no sandbox implementation ships in the repository.
- Plugin state snapshots and `state.invalid` event publication are available in contracts but the runtime does not emit `state.invalid` for manifest denials.
- Plugin tests cover runtime policy in `packages/core/tests/plugin-runtime.test.ts` and the built-in source and analyzer packages; there is no external plugin loading to test yet.

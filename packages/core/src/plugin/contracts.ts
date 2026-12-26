import { z } from "zod";

export const PLUGIN_CAPABILITIES = [
  "diff.read",
  "files.read",
  "context.provide",
  "analysis.classify",
  "changelog.write",
  "version.suggest",
  "output.export",
  "network.request",
  "process.execute",
  "workspace.read",
] as const;

export const pluginManifestSchema = z.object({
  schemaVersion: z.literal(1),
  id: z.string().regex(/^[a-z0-9][a-z0-9._-]*$/),
  name: z.string().min(1),
  version: z.string().regex(/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/),
  trustTier: z.enum(["built-in", "trusted", "community", "unverified"]),
  runtime: z.enum(["in-process", "isolated", "wasm"]),
  capabilities: z.array(z.enum(PLUGIN_CAPABILITIES)).min(1),
  permissions: z.object({
    filesystem: z
      .object({
        scope: z.enum(["none", "project", "specific"]),
        paths: z.array(z.string()).default([]),
      })
      .optional(),
    network: z
      .object({
        scope: z.enum(["none", "approved"]),
        domains: z.array(z.string()).default([]),
      })
      .optional(),
    shell: z
      .object({
        scope: z.enum(["none", "approved"]),
        executables: z.array(z.string()).default([]),
      })
      .optional(),
    workspace: z
      .object({
        scope: z.enum(["none", "project"]),
        projectIds: z.array(z.string()).default([]),
      })
      .optional(),
  }),
});

export type PluginManifest = z.infer<typeof pluginManifestSchema>;
export type PluginCapability = (typeof PLUGIN_CAPABILITIES)[number];

export interface PluginContext {
  projectRoot: string;
  requestId: string;
}

export interface Plugin {
  manifest: PluginManifest;
  activate(context: PluginContext): Promise<void>;
  execute(
    capability: PluginCapability,
    input: unknown,
    context: PluginContext,
  ): Promise<unknown>;
  deactivate(): Promise<void>;
}

export interface PluginSandbox {
  execute(
    plugin: Plugin,
    capability: PluginCapability,
    input: unknown,
    context: PluginContext,
  ): Promise<unknown>;
}

export interface PluginAuditEntry {
  timestamp: string;
  pluginId: string;
  capability: PluginCapability;
  outcome: "allowed" | "denied" | "failed";
  reason?: string;
}

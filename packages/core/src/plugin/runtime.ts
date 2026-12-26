import { DevDiffError } from "../errors/devdiff-error";
import {
  Plugin,
  PluginAuditEntry,
  PluginCapability,
  PluginContext,
  PluginSandbox,
  pluginManifestSchema,
} from "./contracts";
import {
  InMemoryPermissionPolicy,
  PermissionPolicy,
} from "./permission-policy";

export interface PluginRuntimeOptions {
  permissions?: PermissionPolicy;
  sandbox?: PluginSandbox;
}

export class PluginRuntime {
  private readonly plugins = new Map<string, Plugin>();
  private readonly active = new Set<string>();
  private readonly permissions: PermissionPolicy;
  private readonly sandbox?: PluginSandbox;
  private readonly audit: PluginAuditEntry[] = [];

  constructor(options: PluginRuntimeOptions = {}) {
    this.permissions = options.permissions ?? new InMemoryPermissionPolicy();
    this.sandbox = options.sandbox;
  }

  register(plugin: Plugin): void {
    const validation = pluginManifestSchema.safeParse(plugin.manifest);
    if (!validation.success) {
      throw new DevDiffError({
        code: "plugin_denied",
        message: "The plugin manifest is invalid.",
        fix: "Correct the plugin manifest.",
        details: validation.error.flatten(),
      });
    }

    if (this.plugins.has(plugin.manifest.id)) {
      throw new DevDiffError({
        code: "plugin_denied",
        message: `Plugin already registered: ${plugin.manifest.id}`,
      });
    }

    const untrusted =
      plugin.manifest.trustTier === "community" ||
      plugin.manifest.trustTier === "unverified";
    if (untrusted && plugin.manifest.runtime === "in-process") {
      throw new DevDiffError({
        code: "plugin_denied",
        message: `Plugin ${plugin.manifest.id} requires isolation.`,
        fix: "Use an isolated or WASM runtime.",
      });
    }

    if (untrusted && !this.sandbox) {
      throw new DevDiffError({
        code: "plugin_denied",
        message: `Plugin ${plugin.manifest.id} has no sandbox.`,
        fix: "Configure a plugin sandbox before activation.",
      });
    }

    this.plugins.set(plugin.manifest.id, plugin);
  }

  async activate(pluginId: string, context: PluginContext): Promise<void> {
    const plugin = this.plugins.get(pluginId);
    if (!plugin) {
      throw new DevDiffError({
        code: "plugin_denied",
        message: `Plugin is not registered: ${pluginId}`,
      });
    }

    try {
      await plugin.activate(context);
      this.active.add(pluginId);
    } catch (error) {
      throw new DevDiffError({
        code: "plugin_failed",
        message: `Plugin activation failed: ${pluginId}`,
        retryable: true,
        fix: "Check plugin diagnostics and try again.",
        cause: error,
      });
    }
  }

  async execute(
    pluginId: string,
    capability: PluginCapability,
    input: unknown,
    context: PluginContext,
  ): Promise<unknown> {
    const plugin = this.plugins.get(pluginId);
    if (!plugin || !this.active.has(pluginId)) {
      this.auditOperation(
        pluginId,
        capability,
        "denied",
        "Plugin is inactive.",
      );
      throw new DevDiffError({
        code: "plugin_denied",
        message: `Plugin is inactive: ${pluginId}`,
      });
    }

    if (!plugin.manifest.capabilities.includes(capability)) {
      this.auditOperation(
        pluginId,
        capability,
        "denied",
        "Capability is not declared.",
      );
      throw new DevDiffError({
        code: "plugin_denied",
        message: `Plugin ${pluginId} did not declare ${capability}.`,
      });
    }

    if (!this.permissions.isAllowed(pluginId, capability)) {
      this.auditOperation(
        pluginId,
        capability,
        "denied",
        "Permission was not granted.",
      );
      throw new DevDiffError({
        code: "plugin_denied",
        message: `Permission denied: ${pluginId} cannot use ${capability}.`,
        fix: "Grant the capability and try again.",
      });
    }

    try {
      const untrusted =
        plugin.manifest.trustTier === "community" ||
        plugin.manifest.trustTier === "unverified";
      const value =
        untrusted && this.sandbox
          ? await this.sandbox.execute(plugin, capability, input, context)
          : await plugin.execute(capability, input, context);

      this.auditOperation(pluginId, capability, "allowed");
      return value;
    } catch (error) {
      this.auditOperation(pluginId, capability, "failed");
      if (error instanceof DevDiffError) {
        throw error;
      }

      throw new DevDiffError({
        code: "plugin_failed",
        message: `Plugin execution failed: ${pluginId}`,
        retryable: true,
        fix: "Check plugin diagnostics and try again.",
        cause: error,
      });
    }
  }

  async disable(pluginId: string): Promise<void> {
    const plugin = this.plugins.get(pluginId);
    if (!plugin) {
      return;
    }

    if (this.active.has(pluginId)) {
      await plugin.deactivate();
      this.active.delete(pluginId);
    }
  }

  async revoke(pluginId: string): Promise<void> {
    this.permissions.revoke(pluginId);
    await this.disable(pluginId);
  }

  grant(pluginId: string, capability: PluginCapability): void {
    const plugin = this.plugins.get(pluginId);
    if (!plugin) {
      throw new DevDiffError({
        code: "plugin_denied",
        message: `Plugin is not registered: ${pluginId}`,
      });
    }

    if (!plugin.manifest.capabilities.includes(capability)) {
      throw new DevDiffError({
        code: "plugin_denied",
        message: `Plugin ${pluginId} did not declare ${capability}.`,
      });
    }

    this.permissions.grant(pluginId, capability);
  }

  getAuditLog(): PluginAuditEntry[] {
    return [...this.audit];
  }

  private auditOperation(
    pluginId: string,
    capability: PluginCapability,
    outcome: PluginAuditEntry["outcome"],
    reason?: string,
  ): void {
    this.audit.push({
      timestamp: new Date().toISOString(),
      pluginId,
      capability,
      outcome,
      reason,
    });
  }
}

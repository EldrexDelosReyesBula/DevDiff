import { PluginCapability } from "./contracts";

export interface PermissionPolicy {
  grant(pluginId: string, capability: PluginCapability): void;
  revoke(pluginId: string, capability?: PluginCapability): void;
  isAllowed(pluginId: string, capability: PluginCapability): boolean;
}

export class InMemoryPermissionPolicy implements PermissionPolicy {
  private readonly grants = new Map<string, Set<PluginCapability>>();

  grant(pluginId: string, capability: PluginCapability): void {
    const current = this.grants.get(pluginId) ?? new Set<PluginCapability>();
    current.add(capability);
    this.grants.set(pluginId, current);
  }

  revoke(pluginId: string, capability?: PluginCapability): void {
    if (!capability) {
      this.grants.delete(pluginId);
      return;
    }

    const current = this.grants.get(pluginId);
    current?.delete(capability);
    if (current?.size === 0) {
      this.grants.delete(pluginId);
    }
  }

  isAllowed(pluginId: string, capability: PluginCapability): boolean {
    return this.grants.get(pluginId)?.has(capability) ?? false;
  }
}

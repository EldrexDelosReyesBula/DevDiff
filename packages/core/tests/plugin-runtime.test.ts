import { describe, expect, it, vi } from "vitest";
import { Plugin, PluginManifest, PluginSandbox } from "../src/plugin/contracts";
import { PluginRuntime } from "../src/plugin/runtime";

function manifest(
  trustTier: PluginManifest["trustTier"] = "trusted",
  runtime: PluginManifest["runtime"] = "in-process",
): PluginManifest {
  return {
    schemaVersion: 1,
    id: "test-plugin",
    name: "Test Plugin",
    version: "1.0.0",
    trustTier,
    runtime,
    capabilities: ["analysis.classify"],
    permissions: {},
  };
}

function plugin(
  trustTier: PluginManifest["trustTier"] = "trusted",
  runtime: PluginManifest["runtime"] = "in-process",
): Plugin {
  return {
    manifest: manifest(trustTier, runtime),
    activate: vi.fn(async () => {}),
    execute: vi.fn(async () => ({ ok: true })),
    deactivate: vi.fn(async () => {}),
  };
}

const context = {
  projectRoot: "C:\\project",
  requestId: "request-001",
};

describe("PluginRuntime", () => {
  it("runs a trusted plugin only after permission is granted", async () => {
    const runtime = new PluginRuntime();
    const testPlugin = plugin();
    runtime.register(testPlugin);
    await runtime.activate("test-plugin", context);

    await expect(
      runtime.execute("test-plugin", "analysis.classify", {}, context),
    ).rejects.toMatchObject({ code: "plugin_denied" });

    runtime.grant("test-plugin", "analysis.classify");
    await expect(
      runtime.execute("test-plugin", "analysis.classify", {}, context),
    ).resolves.toEqual({ ok: true });
  });

  it("rejects untrusted in-process plugins", () => {
    const runtime = new PluginRuntime();

    expect(() => runtime.register(plugin("unverified"))).toThrow(
      "requires isolation",
    );
  });

  it("uses a sandbox for an isolated community plugin", async () => {
    const sandbox: PluginSandbox = {
      execute: vi.fn(async () => ({ sandboxed: true })),
    };
    const runtime = new PluginRuntime({ sandbox });
    const testPlugin = plugin("community", "isolated");
    runtime.register(testPlugin);
    await runtime.activate("test-plugin", context);
    runtime.grant("test-plugin", "analysis.classify");

    await expect(
      runtime.execute("test-plugin", "analysis.classify", {}, context),
    ).resolves.toEqual({ sandboxed: true });
    expect(sandbox.execute).toHaveBeenCalledOnce();
  });

  it("revokes permission and disables a plugin", async () => {
    const runtime = new PluginRuntime();
    const testPlugin = plugin();
    runtime.register(testPlugin);
    await runtime.activate("test-plugin", context);
    runtime.grant("test-plugin", "analysis.classify");
    await runtime.revoke("test-plugin");

    await expect(
      runtime.execute("test-plugin", "analysis.classify", {}, context),
    ).rejects.toMatchObject({ code: "plugin_denied" });
    expect(testPlugin.deactivate).toHaveBeenCalledOnce();
  });

  it("records denied and allowed operations", async () => {
    const runtime = new PluginRuntime();
    const testPlugin = plugin();
    runtime.register(testPlugin);
    await runtime.activate("test-plugin", context);
    runtime.grant("test-plugin", "analysis.classify");
    await runtime.execute("test-plugin", "analysis.classify", {}, context);

    expect(runtime.getAuditLog()).toEqual([
      expect.objectContaining({
        pluginId: "test-plugin",
        capability: "analysis.classify",
        outcome: "allowed",
      }),
    ]);
  });
});

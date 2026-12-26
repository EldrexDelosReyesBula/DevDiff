import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { DevDiffCore } from "../src/operations/devdiff-core";
import { DevDiffError } from "../src/errors/devdiff-error";

const context = {
  projectRoot: "C:\\project",
  requestId: "request-001",
};

describe("DevDiffCore", () => {
  it("executes a registered operation", async () => {
    const core = new DevDiffCore();
    core.register({
      name: "test.echo",
      inputSchema: z.object({ value: z.string() }),
      outputSchema: z.object({ value: z.string() }),
      handler: (input) => ({ value: input.value }),
    });

    const result = await core.execute<{ value: string }>(
      "test.echo",
      { value: "ok" },
      context,
    );

    expect(result).toEqual({
      ok: true,
      value: { value: "ok" },
      warnings: [],
      diagnostics: [],
    });
  });

  it("returns an actionable error for invalid input", async () => {
    const core = new DevDiffCore();
    core.register({
      name: "test.echo",
      inputSchema: z.object({ value: z.string() }),
      outputSchema: z.object({ value: z.string() }),
      handler: (input) => ({ value: input.value }),
    });

    const result = await core.execute("test.echo", {}, context);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("invalid_input");
      expect(result.error.message).toBe("The operation input is invalid.");
      expect(result.error.details).toEqual(
        expect.objectContaining({
          fieldErrors: expect.objectContaining({
            value: expect.any(Array),
          }),
        }),
      );
    }
  });

  it("returns a registered operation error", async () => {
    const core = new DevDiffCore();
    core.register({
      name: "test.fail",
      inputSchema: z.object({}),
      outputSchema: z.object({}),
      handler: () => {
        throw new DevDiffError({
          code: "state_conflict",
          message: "Resolve the state conflict.",
          fix: "Resolve the conflict marker.",
        });
      },
    });

    const result = await core.execute("test.fail", {}, context);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("state_conflict");
      expect(result.error.fix).toBe("Resolve the conflict marker.");
    }
  });

  it("publishes operation lifecycle events", async () => {
    const core = new DevDiffCore();
    const listener = vi.fn();
    core.getEventBus().subscribe("core.operation.completed", listener);
    core.register({
      name: "test.echo",
      inputSchema: z.object({}),
      outputSchema: z.object({ ok: z.boolean() }),
      handler: () => ({ ok: true }),
    });

    await core.execute("test.echo", {}, context);

    expect(listener).toHaveBeenCalledOnce();
    expect(listener).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "core.operation.completed",
        operation: "test.echo",
        requestId: "request-001",
      }),
    );
  });
});

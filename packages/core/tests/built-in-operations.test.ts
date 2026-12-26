import { describe, expect, it } from "vitest";
import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { createDevDiffCore } from "../src/operations/built-in";
import { ChangeStateSnapshot } from "../src/state/change-state-store";

const context = {
  projectRoot: "",
  requestId: "request-001",
};

describe("built-in operations", () => {
  it("initializes local-only project state", async () => {
    const projectRoot = await fs.mkdtemp(
      path.join(os.tmpdir(), "devdiff-core-"),
    );
    try {
      const core = createDevDiffCore();
      const result = await core.execute<ChangeStateSnapshot>(
        "project.init",
        { sharingEnabled: false },
        { ...context, projectRoot },
      );

      expect(result.ok).toBe(true);
      const config = JSON.parse(
        await fs.readFile(
          path.join(projectRoot, ".devdiff", "config.json"),
          "utf8",
        ),
      );
      expect(config.sharing.enabled).toBe(false);
    } finally {
      await fs.rm(projectRoot, { recursive: true, force: true });
    }
  });

  it("rebuilds derived state from an empty project", async () => {
    const projectRoot = await fs.mkdtemp(
      path.join(os.tmpdir(), "devdiff-core-"),
    );
    try {
      const core = createDevDiffCore();
      const result = await core.execute<ChangeStateSnapshot>(
        "state.rebuild",
        {},
        { ...context, projectRoot },
      );

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.records).toEqual([]);
      }
    } finally {
      await fs.rm(projectRoot, { recursive: true, force: true });
    }
  });
});

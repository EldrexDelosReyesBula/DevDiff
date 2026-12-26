import { describe, expect, it } from "vitest";
import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { SharedStateManager } from "../src/state/shared-state";

async function tempProject(): Promise<string> {
  return fs.mkdtemp(path.join(os.tmpdir(), "devdiff-shared-"));
}

describe("SharedStateManager", () => {
  it("restores an empty project without shared history", async () => {
    const projectRoot = await tempProject();
    try {
      const snapshot = await new SharedStateManager(projectRoot).restore();

      expect(snapshot.records).toEqual([]);
      expect(snapshot.activeRecordIds).toEqual([]);
    } finally {
      await fs.rm(projectRoot, { recursive: true, force: true });
    }
  });

  it("rejects unresolved conflict markers in project configuration", async () => {
    const projectRoot = await tempProject();
    try {
      const devdiffPath = path.join(projectRoot, ".devdiff");
      await fs.mkdir(devdiffPath, { recursive: true });
      await fs.writeFile(
        path.join(devdiffPath, "config.json"),
        `<<<<<<< HEAD\n{"sharing":{"enabled":false}}\n=======\n{"sharing":{"enabled":true}}\n>>>>>>> branch\n`,
        "utf8",
      );

      await expect(
        new SharedStateManager(projectRoot).restore(),
      ).rejects.toMatchObject({
        code: "state_conflict",
      });
    } finally {
      await fs.rm(projectRoot, { recursive: true, force: true });
    }
  });
});

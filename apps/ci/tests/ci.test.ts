import { describe, expect, it } from "vitest";
import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { runCi } from "../src";

const execFileAsync = promisify(execFile);

describe("CI adapter", () => {
  it("returns a successful result for an empty repository", async () => {
    const projectRoot = await fs.mkdtemp(path.join(os.tmpdir(), "devdiff-ci-"));
    try {
      await execFileAsync("git", ["init"], { cwd: projectRoot });
      const result = await runCi(projectRoot);

      expect(result.ok).toBe(true);
      expect(result.records).toEqual([]);
      expect(result.errors).toEqual([]);
    } finally {
      await fs.rm(projectRoot, { recursive: true, force: true });
    }
  });
});

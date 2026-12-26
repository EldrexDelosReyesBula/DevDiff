import { describe, expect, it } from "vitest";
import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { GitSource, parseGitNameStatus } from "../src";

const execFileAsync = promisify(execFile);

describe("GitSource", () => {
  it("parses added, modified, deleted, and renamed files", () => {
    expect(
      parseGitNameStatus(
        "A\tsrc/new.ts\nM\tsrc/changed.ts\nD\tsrc/old.ts\nR100\told.ts\tnew.ts\n",
      ),
    ).toEqual([
      { status: "A", path: "src/new.ts" },
      { status: "M", path: "src/changed.ts" },
      { status: "D", path: "src/old.ts" },
      { status: "R100", oldPath: "old.ts", path: "new.ts" },
    ]);
  });

  it("reads staged changes from a Git repository", async () => {
    const projectRoot = await fs.mkdtemp(
      path.join(os.tmpdir(), "devdiff-git-"),
    );
    try {
      await execFileAsync("git", ["init"], { cwd: projectRoot });
      await execFileAsync("git", ["config", "user.email", "test@example.com"], {
        cwd: projectRoot,
      });
      await execFileAsync("git", ["config", "user.name", "Test"], {
        cwd: projectRoot,
      });
      await fs.writeFile(path.join(projectRoot, "file.txt"), "one\n");
      await execFileAsync("git", ["add", "file.txt"], {
        cwd: projectRoot,
      });
      await execFileAsync("git", ["commit", "-m", "initial"], {
        cwd: projectRoot,
      });
      await fs.writeFile(path.join(projectRoot, "file.txt"), "two\n");
      await execFileAsync("git", ["add", "file.txt"], {
        cwd: projectRoot,
      });

      const records = await new GitSource().read(
        {
          source: { kind: "git", id: "git" },
          request: { mode: "staged" },
        },
        {
          projectRoot,
          requestId: "request-001",
        },
      );

      expect(records).toHaveLength(1);
      expect(records[0].summary).toBe("Changed file.txt");
      expect(records[0].evidence[0].data).toEqual(
        expect.objectContaining({
          path: "file.txt",
          status: "M",
        }),
      );
    } finally {
      await fs.rm(projectRoot, { recursive: true, force: true });
    }
  });
});

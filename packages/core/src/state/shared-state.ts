import * as fs from "node:fs/promises";
import * as path from "node:path";
import { Dirent } from "node:fs";
import { DevDiffError } from "../errors/devdiff-error";
import { ChangeStateSnapshot, ChangeStateStore } from "./change-state-store";

function isNodeError(error: unknown): error is NodeJS.ErrnoException {
  return error instanceof Error && "code" in error;
}

export class SharedStateManager {
  constructor(private readonly projectRoot: string) {}

  async restore(): Promise<ChangeStateSnapshot> {
    await this.validateMutableFiles();
    return new ChangeStateStore(this.projectRoot).rebuild();
  }

  async validateMutableFiles(): Promise<void> {
    const configPath = path.join(this.projectRoot, ".devdiff", "config.json");
    await this.validateConflictMarkers(configPath);

    const draftsPath = path.join(
      this.projectRoot,
      ".devdiff",
      "changelog",
      "drafts",
    );
    let entries: Dirent<string>[];
    try {
      entries = await fs.readdir(draftsPath, {
        withFileTypes: true,
        encoding: "utf8",
      });
    } catch (error) {
      if (isNodeError(error) && error.code === "ENOENT") {
        return;
      }
      throw new DevDiffError({
        code: "state_invalid",
        message: "Could not read changelog drafts.",
        retryable: true,
        fix: "Check file permissions and try again.",
        cause: error,
      });
    }

    for (const entry of entries) {
      if (entry.isFile()) {
        await this.validateConflictMarkers(path.join(draftsPath, entry.name));
      }
    }
  }

  private async validateConflictMarkers(filePath: string): Promise<void> {
    let contents: string;
    try {
      contents = await fs.readFile(filePath, "utf8");
    } catch (error) {
      if (isNodeError(error) && error.code === "ENOENT") {
        return;
      }
      throw new DevDiffError({
        code: "state_invalid",
        message: `Could not read ${filePath}.`,
        retryable: true,
        fix: "Check file permissions and try again.",
        cause: error,
      });
    }

    if (
      contents.includes("<<<<<<<") ||
      contents.includes(">>>>>>>") ||
      contents.includes("=======")
    ) {
      throw new DevDiffError({
        code: "state_conflict",
        message: `Resolve the conflict markers in ${filePath}.`,
        retryable: false,
        fix: "Edit the file, remove conflict markers, and try again.",
      });
    }
  }
}

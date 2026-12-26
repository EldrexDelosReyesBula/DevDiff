import { describe, expect, it } from "vitest";
import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { ChangeRecord } from "../src/contracts/change";
import { ChangeStateStore } from "../src/state/change-state-store";

function change(id: string, summary = "Added workspace export"): ChangeRecord {
  return {
    schemaVersion: 1,
    id,
    source: {
      kind: "git",
      id: `commit-${id}`,
    },
    timestamp: "2026-12-22T12:00:00.000Z",
    contentHash: `sha256:${id}`,
    lifecycle: "captured",
    evidence: [],
    relationships: {
      related: [],
      reverts: [],
      supersedes: [],
    },
    summary,
    metadata: {},
  };
}

async function tempProject(): Promise<string> {
  return fs.mkdtemp(path.join(os.tmpdir(), "devdiff-state-"));
}

describe("ChangeStateStore", () => {
  it("appends records and deduplicates identical IDs", async () => {
    const projectRoot = await tempProject();
    try {
      const store = new ChangeStateStore(projectRoot);
      const record = change("change-001");

      const first = await store.merge([record]);
      const second = await store.merge([record]);
      const loaded = await store.load();

      expect(first.added).toBe(1);
      expect(second.duplicates).toBe(1);
      expect(loaded.records).toEqual([record]);
    } finally {
      await fs.rm(projectRoot, { recursive: true, force: true });
    }
  });

  it("deduplicates records when only observation timestamps differ", async () => {
    const projectRoot = await tempProject();
    try {
      const store = new ChangeStateStore(projectRoot);
      const original = change("change-001");
      original.evidence = [
        {
          kind: "metadata",
          source: "git",
          contentHash: "sha256:evidence-001",
          observedAt: "2026-12-22T12:00:00.000Z",
          data: { path: "src/index.ts" },
        },
      ];
      const repeated = {
        ...original,
        timestamp: "2026-12-23T12:00:00.000Z",
        evidence: original.evidence.map((item) => ({
          ...item,
          observedAt: "2026-12-23T12:00:00.000Z",
        })),
      };

      const first = await store.merge([original]);
      const second = await store.merge([repeated]);
      const loaded = await store.load();

      expect(first.added).toBe(1);
      expect(second.duplicates).toBe(1);
      expect(second.conflicts).toBe(0);
      expect(loaded.records).toEqual([original]);
    } finally {
      await fs.rm(projectRoot, { recursive: true, force: true });
    }
  });

  it("reports conflicting immutable records without overwriting them", async () => {
    const projectRoot = await tempProject();
    try {
      const store = new ChangeStateStore(projectRoot);
      await store.merge([change("change-001", "Original")]);

      const result = await store.merge([
        change("change-001", "Conflicting replacement"),
      ]);
      const loaded = await store.load();

      expect(result.conflicts).toBe(1);
      expect(result.warnings).toHaveLength(1);
      expect(loaded.records[0].summary).toBe("Original");
    } finally {
      await fs.rm(projectRoot, { recursive: true, force: true });
    }
  });

  it("skips invalid JSON lines and rebuilds a derived snapshot", async () => {
    const projectRoot = await tempProject();
    try {
      const store = new ChangeStateStore(projectRoot);
      const historyPath = path.join(
        projectRoot,
        ".devdiff",
        "history",
        "changes.jsonl",
      );
      await fs.mkdir(path.dirname(historyPath), { recursive: true });
      await fs.writeFile(
        historyPath,
        `${JSON.stringify(change("change-001"))}\nnot-json\n`,
        "utf8",
      );

      const snapshot = await store.rebuild();

      expect(snapshot.records).toHaveLength(1);
      expect(snapshot.activeRecordIds).toEqual(["change-001"]);
      expect(snapshot.invalidRecords).toHaveLength(1);
      expect(snapshot.warnings).toHaveLength(1);

      const persisted = JSON.parse(
        await fs.readFile(
          path.join(projectRoot, ".devdiff", "state.json"),
          "utf8",
        ),
      );
      expect(persisted.activeRecordIds).toEqual(["change-001"]);
    } finally {
      await fs.rm(projectRoot, { recursive: true, force: true });
    }
  });

  it("marks records reverted by relationships as inactive", async () => {
    const projectRoot = await tempProject();
    try {
      const store = new ChangeStateStore(projectRoot);
      const original = change("change-001");
      const revert = change("change-002");
      revert.relationships.reverts = ["change-001"];
      await store.merge([original, revert]);

      const snapshot = await store.rebuild();

      expect(snapshot.activeRecordIds).toEqual(["change-002"]);
    } finally {
      await fs.rm(projectRoot, { recursive: true, force: true });
    }
  });
});

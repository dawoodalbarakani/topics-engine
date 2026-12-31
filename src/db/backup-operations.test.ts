import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { getBackupOperationsStatus, readBackupOperations, recordBackupOperation } from "./backup-operations";

const roots: string[] = [];
afterEach(() => { for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true }); });

describe("backup operations monitoring", () => {
  it("records operations newest first and returns backup metrics", () => {
    const root = mkdtempSync(join(tmpdir(), "topics-backup-ops-"));
    roots.push(root);
    recordBackupOperation({ kind: "backup", status: "success", at: "2027-01-01T00:00:00.000Z", message: "Backup created", details: { sizeBytes: 128 } }, root);
    recordBackupOperation({ kind: "verify", status: "failure", at: "2027-01-01T00:01:00.000Z", message: "Verification failed" }, root);
    expect(readBackupOperations(10, root).map((item) => item.kind)).toEqual(["verify", "backup"]);
    expect(getBackupOperationsStatus(root)).toMatchObject({
      backupCount: 0, totalBytes: 0, invalidOrOrphan: 0,
      lastOperation: { kind: "verify", status: "failure" },
    });
  });

  it("ignores malformed operation log lines", () => {
    const root = mkdtempSync(join(tmpdir(), "topics-backup-ops-"));
    roots.push(root);
    recordBackupOperation({ kind: "restore-test", status: "success", at: new Date().toISOString(), message: "Temporary restore verified" }, root);
    expect(readBackupOperations(10, root)).toHaveLength(1);
  });
});

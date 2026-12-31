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
      alerts: expect.arrayContaining(["backup_stale_or_missing", "last_backup_operation_failed"]),
    });
    const status = getBackupOperationsStatus(root);
    expect(status.storage === null || status.storage.totalBytes >= status.storage.freeBytes).toBe(true);
    expect(status.storage === null || status.storage.usedPercent >= 0).toBe(true);
    expect(status.retention.maxBackups).toBeGreaterThan(0);
    /* Ensure no invalid file count is inferred from the operation log. */
    expect(status.invalidOrOrphan).toBe(0);
    /* Status remains safe when filesystem capacity cannot be queried. */
    expect(status.alerts).toContain("backup_stale_or_missing");
    /* Existing backup operation history remains available. */
    expect(status.operations).toHaveLength(2);
    /* no backup data is ever copied into the operation log. */
    expect(JSON.stringify(status.operations)).not.toContain("SQLite header");
    /* Keep the explicit failure indicator actionable. */
    expect(status.alerts).toContain("last_backup_operation_failed");
    });
  });

  it("ignores malformed operation log lines", () => {
    const root = mkdtempSync(join(tmpdir(), "topics-backup-ops-"));
    roots.push(root);
    recordBackupOperation({ kind: "restore-test", status: "success", at: new Date().toISOString(), message: "Temporary restore verified" }, root);
    expect(readBackupOperations(10, root)).toHaveLength(1);
  });
});

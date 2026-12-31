import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { runMigrations } from "./migrate.mjs";
import { createStoredDatabaseBackup, listDatabaseBackups } from "./backup-history";

const directories: string[] = [];
afterEach(() => { for (const directory of directories.splice(0)) rmSync(directory, { recursive: true, force: true }); });

describe("persistent SQLite backup history", () => {
  it("stores a verified snapshot with a checksum and lists it newest first", async () => {
    const root = mkdtempSync(join(tmpdir(), "topics-backup-history-"));
    directories.push(root);
    const databasePath = join(root, "source.db");
    const backupDirectory = join(root, "backups");
    runMigrations(databasePath);

    const backup = await createStoredDatabaseBackup(databasePath, backupDirectory);
    const entries = listDatabaseBackups(backupDirectory);

    expect(backup.filename).toMatch(/^topics-engine-.*\.sqlite$/);
    expect(backup.sha256).toMatch(/^[a-f0-9]{64}$/);
    expect(backup.verified).toBe(true);
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({ filename: backup.filename, sha256: backup.sha256, verified: true });
  });

  it("returns an empty history when the backup directory does not exist", () => {
    const root = mkdtempSync(join(tmpdir(), "topics-backup-history-"));
    directories.push(root);
    expect(listDatabaseBackups(join(root, "not-created"))).toEqual([]);
  });
});

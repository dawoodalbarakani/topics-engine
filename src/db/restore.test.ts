import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Database from "better-sqlite3";
import { afterEach, describe, expect, it } from "vitest";
import { runMigrations } from "./migrate.mjs";
import { restoreDatabaseBackup } from "./restore";

const roots: string[] = [];
afterEach(() => { for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true }); });

describe("offline SQLite restore", () => {
  it("validates the source, snapshots the current database, then atomically replaces it", async () => {
    const root = mkdtempSync(join(tmpdir(), "topics-restore-"));
    roots.push(root);
    const databasePath = join(root, "topics.db");
    const backupPath = join(root, "candidate.sqlite");
    const backupDirectory = join(root, "backups");
    mkdirSync(backupDirectory);
    runMigrations(databasePath);
    const live = new Database(databasePath);
    live.exec("CREATE TABLE restore_marker (value TEXT NOT NULL); INSERT INTO restore_marker VALUES ('before');");
    live.close();

    const source = new Database(databasePath, { readonly: true });
    const snapshot = join(root, "snapshot.sqlite");
    await source.backup(snapshot);
    source.close();
    const candidate = readFileSync(snapshot);
    writeFileSync(backupPath, candidate);

    const candidateDb = new Database(backupPath);
    candidateDb.exec("INSERT INTO restore_marker VALUES ('after');");
    candidateDb.close();

    const result = await restoreDatabaseBackup(backupPath, databasePath, backupDirectory);
    expect(result.preRestoreBackup).toBeTruthy();
    const restored = new Database(databasePath, { readonly: true });
    expect(restored.prepare("SELECT value FROM restore_marker").all()).toEqual([{ value: "before" }, { value: "after" }]);
    restored.close();
  });

  it("rejects an invalid backup without changing the live database", async () => {
    const root = mkdtempSync(join(tmpdir(), "topics-restore-invalid-"));
    roots.push(root);
    const databasePath = join(root, "topics.db");
    const invalidPath = join(root, "invalid.sqlite");
    runMigrations(databasePath);
    writeFileSync(invalidPath, Buffer.from("not sqlite"));
    await expect(restoreDatabaseBackup(invalidPath, databasePath, join(root, "backups"))).rejects.toThrow();
    expect(readFileSync(databasePath).byteLength).toBeGreaterThan(0);
  });
});

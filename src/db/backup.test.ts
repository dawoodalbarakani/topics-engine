import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Database from "better-sqlite3";
import { afterEach, describe, expect, it } from "vitest";
import { runMigrations } from "./migrate.mjs";
import { createDatabaseBackup } from "./backup";

const directories: string[] = [];

afterEach(() => {
  for (const directory of directories.splice(0)) rmSync(directory, { recursive: true, force: true });
});

describe("SQLite online backup", () => {
  it("creates a consistent standalone SQLite snapshot", async () => {
    const directory = mkdtempSync(join(tmpdir(), "topics-backup-test-"));
    directories.push(directory);
    const source = join(directory, "source.db");
    runMigrations(source);

    const bytes = await createDatabaseBackup(source);
    const snapshotPath = join(directory, "snapshot.db");
    writeFileSync(snapshotPath, bytes);
    const snapshot = new Database(snapshotPath, { readonly: true, fileMustExist: true });
    try {
      expect(snapshot.pragma("integrity_check", { simple: true })).toBe("ok");
      expect(snapshot.prepare("SELECT COUNT(*) AS count FROM schema_migrations").get()).toMatchObject({ count: expect.any(Number) });
    } finally {
      snapshot.close();
    }
  });

  it("rejects in-memory databases", async () => {
    await expect(createDatabaseBackup(":memory:")).rejects.toThrow("In-memory databases cannot be backed up");
  });
});

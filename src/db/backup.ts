import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Database from "better-sqlite3";

export async function createDatabaseBackup(
  databasePath = process.env.SQLITE_DATABASE_PATH ?? "./data/topics.db",
): Promise<Buffer> {
  if (databasePath === ":memory:") throw new Error("In-memory databases cannot be backed up");
  const directory = mkdtempSync(join(tmpdir(), "topics-engine-backup-"));
  const destination = join(directory, "topics-backup.sqlite");
  let database: Database.Database | undefined;
  try {
    database = new Database(databasePath, { readonly: true, fileMustExist: true, timeout: 5_000 });
    await database.backup(destination);
    return readFileSync(destination);
  } finally {
    database?.close();
    rmSync(directory, { recursive: true, force: true });
  }
}

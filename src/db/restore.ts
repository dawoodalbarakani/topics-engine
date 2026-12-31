import { randomUUID } from "node:crypto";
import { closeSync, existsSync, openSync, readFileSync, renameSync, rmSync, writeFileSync, fsyncSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import Database from "better-sqlite3";
import { createStoredDatabaseBackup, type DatabaseBackupRecord } from "./backup-history";
import { verifyDatabaseBackup } from "./backup";

export interface RestoreResult {
  restoredBytes: number;
  preRestoreBackup: DatabaseBackupRecord | null;
}

export async function restoreDatabaseBackup(
  sourcePath: string,
  databasePath = process.env.SQLITE_DATABASE_PATH ?? "./data/topics.db",
  backupDirectory = process.env.SQLITE_BACKUP_DIRECTORY ?? "./data/backups",
): Promise<RestoreResult> {
  const target = resolve(databasePath);
  const source = resolve(sourcePath);
  if (source === target) throw new Error("Restore source must be different from the live database");
  if (databasePath === ":memory:") throw new Error("In-memory databases cannot be restored");
  if (!existsSync(source)) throw new Error("Restore source does not exist");

  const bytes = readFileSync(source);
  const verification = await verifyDatabaseBackup(bytes);
  if (!verification.valid) throw new Error("Restore source failed integrity or migration verification");

  const parent = dirname(target);
  const staged = join(parent, `.topics-restore-${randomUUID()}.sqlite`);
  const rollback = join(parent, `.topics-rollback-${randomUUID()}.sqlite`);
  let liveMoved = false;
  let stagedExists = false;
  let preRestoreBackup: DatabaseBackupRecord | null = null;

  try {
    if (existsSync(target)) {
      preRestoreBackup = await createStoredDatabaseBackup(target, backupDirectory);
      const live = new Database(target, { timeout: 5_000 });
      try {
        const checkpoint = live.pragma("wal_checkpoint(TRUNCATE)") as Array<{ busy: number }>;
        if (checkpoint[0]?.busy) throw new Error("Database is busy; stop all application workers before restore");
      } finally {
        live.close();
      }
    }

    writeFileSync(staged, bytes, { flag: "wx" });
    stagedExists = true;
    const descriptor = openSync(staged, "r");
    try { fsyncSync(descriptor); } finally { closeSync(descriptor); }

    const stagedVerification = await verifyDatabaseBackup(readFileSync(staged));
    if (!stagedVerification.valid) throw new Error("Staged restore file failed verification");

    if (existsSync(target)) {
      renameSync(target, rollback);
      liveMoved = true;
    }
    try {
      renameSync(staged, target);
      stagedExists = false;
    } catch (error) {
      if (liveMoved) {
        renameSync(rollback, target);
        liveMoved = false;
      }
      throw error;
    }

    rmSync(`${target}-wal`, { force: true });
    rmSync(`${target}-shm`, { force: true });
    if (liveMoved) {
      rmSync(rollback, { force: true });
      liveMoved = false;
    }
    return { restoredBytes: bytes.byteLength, preRestoreBackup };
  } catch (error) {
    if (liveMoved && !existsSync(target)) {
      renameSync(rollback, target);
      liveMoved = false;
    }
    throw error;
  } finally {
    if (stagedExists) rmSync(staged, { force: true });
    if (liveMoved && existsSync(rollback) && !existsSync(target)) renameSync(rollback, target);
  }
}

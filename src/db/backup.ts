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


import { readdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

export interface BackupVerification {
  valid: boolean;
  integrity: "ok" | "failed";
  migrations: { applied: number; required: number; pending: number; unknown: number };
  message: string;
}

export async function verifyDatabaseBackup(
  bytes: Buffer,
  migrationsDirectory = resolve(process.cwd(), "drizzle/sqlite"),
): Promise<BackupVerification> {
  const directory = mkdtempSync(join(tmpdir(), "topics-engine-verify-"));
  const backupPath = join(directory, "uploaded-backup.sqlite");
  let database: Database.Database | undefined;
  try {
    writeFileSync(backupPath, bytes, { flag: "wx" });
    database = new Database(backupPath, { readonly: true, fileMustExist: true, timeout: 2_000 });
    const integrity = database.pragma("integrity_check", { simple: true }) === "ok" ? "ok" : "failed";
    const hasMigrationTable = Boolean(database.prepare(
      "SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'schema_migrations'",
    ).get());
    if (!hasMigrationTable) {
      return {
        valid: false,
        integrity,
        migrations: { applied: 0, required: 0, pending: 0, unknown: 0 },
        message: "الملف لا يحتوي على سجل ترحيلات Topics Engine.",
      };
    }

    const appliedNames = new Set(
      (database.prepare("SELECT name FROM schema_migrations").all() as Array<{ name: string }>).map((row) => row.name),
    );
    const requiredNames = readdirSync(migrationsDirectory).filter((file) => file.endsWith(".sql"));
    const pending = requiredNames.filter((name) => !appliedNames.has(name)).length;
    const unknown = [...appliedNames].filter((name) => !requiredNames.includes(name)).length;
    const valid = integrity === "ok" && pending === 0 && unknown === 0;
    return {
      valid,
      integrity,
      migrations: { applied: appliedNames.size, required: requiredNames.length, pending, unknown },
      message: valid
        ? "النسخة سليمة ومتوافقة مع ترحيلات الإصدار الحالي."
        : "النسخة غير متوافقة: تحقق من سلامة SQLite وترحيلاتها قبل استخدامها.",
    };
  } catch {
    return {
      valid: false,
      integrity: "failed",
      migrations: { applied: 0, required: 0, pending: 0, unknown: 0 },
      message: "ملف SQLite غير صالح أو تالف.",
    };
  } finally {
    database?.close();
    rmSync(directory, { recursive: true, force: true });
  }
}

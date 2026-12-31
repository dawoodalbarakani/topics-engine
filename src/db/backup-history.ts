import { createHash, randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { createDatabaseBackup, verifyDatabaseBackup } from "./backup";

export interface DatabaseBackupRecord {
  filename: string;
  createdAt: string;
  sizeBytes: number;
  sha256: string;
  verified: boolean;
}

function backupDirectoryPath(directory = process.env.SQLITE_BACKUP_DIRECTORY ?? "./data/backups") {
  return resolve(directory);
}

export async function createStoredDatabaseBackup(
  databasePath = process.env.SQLITE_DATABASE_PATH ?? "./data/topics.db",
  directory = backupDirectoryPath(),
): Promise<DatabaseBackupRecord> {
  const backupBytes = await createDatabaseBackup(databasePath);
  const verification = await verifyDatabaseBackup(backupBytes);
  if (!verification.valid) throw new Error("Generated backup did not pass verification");

  mkdirSync(directory, { recursive: true });
  const createdAt = new Date().toISOString();
  const timestamp = createdAt.replace(/[:.]/g, "-");
  const filename = `topics-engine-${timestamp}-${randomUUID().slice(0, 8)}.sqlite`;
  const destination = join(directory, filename);
  const manifestPath = join(directory, `${filename}.json`);
  const record: DatabaseBackupRecord = {
    filename,
    createdAt,
    sizeBytes: backupBytes.byteLength,
    sha256: createHash("sha256").update(backupBytes).digest("hex"),
    verified: true,
  };

  writeFileSync(destination, backupBytes, { flag: "wx" });
  try {
    const temporaryManifest = join(directory, `.${filename}.${randomUUID()}.tmp`);
    writeFileSync(temporaryManifest, JSON.stringify(record, null, 2), { flag: "wx" });
    const { renameSync } = await import("node:fs");
    renameSync(temporaryManifest, manifestPath);
  } catch (error) {
    const { unlinkSync } = await import("node:fs");
    unlinkSync(destination);
    throw error;
  }
  return record;
}

export function listDatabaseBackups(directory = backupDirectoryPath()): DatabaseBackupRecord[] {
  const root = resolve(directory);
  if (!existsSync(root)) return [];
  return readdirSync(root)
    .filter((name) => /^topics-engine-[\w.-]+\.sqlite\.json$/.test(name))
    .flatMap((manifestName) => {
      try {
        const parsed = JSON.parse(readFileSync(join(root, manifestName), "utf8")) as DatabaseBackupRecord;
        if (
          parsed.filename !== manifestName.slice(0, -5) ||
          !/^topics-engine-[\w.-]+\.sqlite$/.test(parsed.filename) ||
          !existsSync(join(root, parsed.filename)) ||
          !statSync(join(root, parsed.filename)).isFile() ||
          !Number.isFinite(parsed.sizeBytes) ||
          !/^[a-f0-9]{64}$/.test(parsed.sha256)
        ) return [];
        return [{ ...parsed, verified: parsed.verified === true }];
      } catch {
        return [];
      }
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

import { createHash, randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync, renameSync, unlinkSync } from "node:fs";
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
  const temporaryManifest = join(directory, `.${filename}.${crypto.randomUUID()}.tmp`);
  try {
    writeFileSync(temporaryManifest, JSON.stringify(record, null, 2), { flag: "wx" });
    renameSync(temporaryManifest, manifestPath);
  } catch (error) {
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
        const backupPath = join(root, parsed.filename);
        if (
          parsed.filename !== manifestName.slice(0, -5) ||
          !/^topics-engine-[\w.-]+\.sqlite$/.test(parsed.filename) ||
          !existsSync(backupPath) ||
          !statSync(backupPath).isFile() ||
          !Number.isFinite(parsed.sizeBytes) ||
          !/^[a-f0-9]{64}$/.test(parsed.sha256) ||
          !Number.isFinite(Date.parse(parsed.createdAt))
        ) return [];
        const bytes = readFileSync(backupPath);
        if (bytes.byteLength !== parsed.sizeBytes || createHash("sha256").update(bytes).digest("hex") !== parsed.sha256) return [];
        return [{ ...parsed, verified: parsed.verified === true }];
      } catch {
        return [];
      }
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

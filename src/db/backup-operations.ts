import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, statfsSync } from "node:fs";
import { join, resolve } from "node:path";
import { listDatabaseBackups } from "./backup-history";

export type BackupOperationKind = "backup" | "verify" | "prune" | "restore-test" | "restore";
export type BackupOperationStatus = "success" | "failure";

export interface BackupOperation {
  kind: BackupOperationKind;
  status: BackupOperationStatus;
  at: string;
  durationMs?: number;
  message: string;
  details?: Record<string, number | string | boolean>;
}

function directoryPath(directory = process.env.SQLITE_BACKUP_DIRECTORY ?? "./data/backups") {
  return resolve(directory);
}

export function recordBackupOperation(operation: BackupOperation, directory = directoryPath()): void {
  mkdirSync(directory, { recursive: true });
  appendFileSync(join(directory, "operations.jsonl"), `${JSON.stringify(operation)}\n`, { encoding: "utf8", mode: 0o600 });
}

export function readBackupOperations(limit = 20, directory = directoryPath()): BackupOperation[] {
  if (!Number.isInteger(limit) || limit < 1 || limit > 200) throw new Error("Operation limit must be between 1 and 200");
  const path = join(directory, "operations.jsonl");
  if (!existsSync(path)) return [];
  return readFileSync(path, "utf8").split("\n").filter(Boolean).slice(-limit).reverse().flatMap((line) => {
    try {
      const item = JSON.parse(line) as BackupOperation;
      if (!["backup", "verify", "prune", "restore-test", "restore"].includes(item.kind) ||
          !["success", "failure"].includes(item.status) || !Number.isFinite(Date.parse(item.at)) ||
          typeof item.message !== "string") return [];
      return [item];
    } catch { return []; }
  });
}

export function getBackupOperationsStatus(directory = directoryPath()) {
  const root = directoryPath(directory);
  const backups = listDatabaseBackups(root);
  const names = existsSync(root) ? readdirSync(root) : [];
  const manifests = names.filter((name) => name.startsWith("topics-engine-") && name.endsWith(".sqlite.json"));
  const backupFiles = names.filter((name) => name.startsWith("topics-engine-") && name.endsWith(".sqlite"));
  const validNames = new Set(backups.map((item) => item.filename));
  const invalidOrOrphan = backupFiles.filter((name) => !validNames.has(name)).length +
    manifests.filter((name) => !validNames.has(name.slice(0, -5))).length;
  const operations = readBackupOperations(20, root);
  const latest = backups[0] ?? null;
  const latestAgeMs = latest ? Math.max(0, Date.now() - Date.parse(latest.createdAt)) : null;
  let storage: { totalBytes: number; freeBytes: number; usedBytes: number; usedPercent: number } | null = null;
  try {
    const fs = statfsSync(root);
    const totalBytes = Number(fs.blocks) * Number(fs.bsize);
    const freeBytes = Number(fs.bavail) * Number(fs.bsize);
    storage = { totalBytes, freeBytes, usedBytes: Math.max(0, totalBytes - freeBytes), usedPercent: totalBytes > 0 ? Math.round(((totalBytes - freeBytes) / totalBytes) * 10000) / 100 : 0 };
  } catch { /* Filesystem statistics may be unavailable on mounted volumes. */ }
  const maxAgeHours = Number(process.env.SQLITE_BACKUP_ALERT_MAX_AGE_HOURS ?? 26);
  const maxDiskPercent = Number(process.env.SQLITE_BACKUP_ALERT_DISK_PERCENT ?? 90);
  const alerts: string[] = [];
  if (latestAgeMs === null || latestAgeMs > maxAgeHours * 3600000) alerts.push("backup_stale_or_missing");
  if (invalidOrOrphan > 0) alerts.push("invalid_or_orphan_backups");
  if (storage && storage.usedPercent >= maxDiskPercent) alerts.push("backup_volume_space_critical");
  if (operations[0]?.status === "failure") alerts.push("last_backup_operation_failed");
  return {
    backupCount: backups.length,
    totalBytes: backups.reduce((sum, item) => sum + item.sizeBytes, 0),
    latestBackup: latest,
    latestAgeMs,
    storage,
    alerts,
    invalidOrOrphan,
    operations,
    lastOperation: operations[0] ?? null,
    retention: {
      days: Number(process.env.SQLITE_BACKUP_RETENTION_DAYS ?? 30),
      maxBackups: Number(process.env.SQLITE_BACKUP_RETENTION_MAX ?? 30),
    },
  };
}

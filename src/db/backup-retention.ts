import { unlinkSync } from "node:fs";
import { join, resolve } from "node:path";
import { listDatabaseBackups, type DatabaseBackupRecord } from "./backup-history";

export interface BackupPruneResult {
  retained: string[];
  deleted: string[];
  ignored: number;
}

export function pruneDatabaseBackups(options: {
  directory?: string;
  now?: Date;
  retentionDays?: number;
  maxBackups?: number;
} = {}): BackupPruneResult {
  const directory = resolve(options.directory ?? process.env.SQLITE_BACKUP_DIRECTORY ?? "./data/backups");
  const now = options.now ?? new Date();
  const retentionDays = options.retentionDays ?? Number(process.env.SQLITE_BACKUP_RETENTION_DAYS ?? 30);
  const maxBackups = options.maxBackups ?? Number(process.env.SQLITE_BACKUP_RETENTION_MAX ?? 30);
  if (!Number.isFinite(retentionDays) || retentionDays < 1) throw new Error("Retention days must be at least 1");
  if (!Number.isInteger(maxBackups) || maxBackups < 1) throw new Error("Maximum backups must be at least 1");

  const all = listDatabaseBackups(directory);
  const cutoff = now.getTime() - retentionDays * 24 * 60 * 60 * 1000;
  const keep = all.filter((record, index) => index === 0 || (index < maxBackups && Date.parse(record.createdAt) >= cutoff));
  const keepNames = new Set(keep.map((record) => record.filename));
  const deleted: string[] = [];

  for (const record of all) {
    if (keepNames.has(record.filename)) continue;
    unlinkSync(join(directory, record.filename));
    unlinkSync(join(directory, `${record.filename}.json`));
    deleted.push(record.filename);
  }

  return { retained: keep.map((record) => record.filename), deleted, ignored: 0 };
}

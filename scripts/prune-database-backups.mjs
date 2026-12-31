import { createHash } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, unlinkSync } from "node:fs";
import { join, resolve } from "node:path";

const directory = resolve(process.env.SQLITE_BACKUP_DIRECTORY ?? "./data/backups");
const retentionDays = Number(process.env.SQLITE_BACKUP_RETENTION_DAYS ?? 30);
const maxBackups = Number(process.env.SQLITE_BACKUP_RETENTION_MAX ?? 30);
if (!Number.isFinite(retentionDays) || retentionDays < 1) throw new Error("SQLITE_BACKUP_RETENTION_DAYS must be >= 1");
if (!Number.isInteger(maxBackups) || maxBackups < 1) throw new Error("SQLITE_BACKUP_RETENTION_MAX must be >= 1");
if (!existsSync(directory)) { console.log("No backup directory; nothing to prune."); process.exit(0); }

const records = readdirSync(directory)
  .filter((name) => name.startsWith("topics-engine-") && name.endsWith(".sqlite.json"))
  .flatMap((manifestName) => {
    try {
      const record = JSON.parse(readFileSync(join(directory, manifestName), "utf8"));
      if (manifestName !== `${record.filename}.json` || typeof record.filename !== "string" || !record.filename.startsWith("topics-engine-") || !record.filename.endsWith(".sqlite") || record.filename.includes("/") || record.filename.includes("\\\\")) return [];
      const path = join(directory, record.filename);
      if (!existsSync(path) || !statSync(path).isFile()) return [];
      const bytes = readFileSync(path);
      if (bytes.byteLength !== record.sizeBytes || createHash("sha256").update(bytes).digest("hex") !== record.sha256 || !Number.isFinite(Date.parse(record.createdAt))) return [];
      return [record];
    } catch { return []; }
  })
  .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

const cutoff = Date.now() - retentionDays * 86400000;
const keep = records.filter((record, index) => index === 0 || (index < maxBackups && Date.parse(record.createdAt) >= cutoff));
const keepSet = new Set(keep.map((record) => record.filename));
const deleted = [];
for (const record of records) {
  if (keepSet.has(record.filename)) continue;
  unlinkSync(join(directory, record.filename));
  unlinkSync(join(directory, `${record.filename}.json`));
  deleted.push(record.filename);
}
const outcome = { retained: keep.map((record) => record.filename), deleted, ignoredUnverified: true };\nappendFileSync(join(directory, "operations.jsonl"), JSON.stringify({ kind: "prune", status: "success", at: new Date().toISOString(), message: "Backup retention completed", details: { retained: keep.length, deleted: deleted.length } }) + "\\n", { mode: 0o600 });\nconsole.log(JSON.stringify(outcome, null, 2));

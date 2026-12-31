import { createHash, randomUUID } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import Database from "better-sqlite3";

const databasePath = resolve(process.env.SQLITE_DATABASE_PATH ?? "./data/topics.db");
const backupDirectory = resolve(process.env.SQLITE_BACKUP_DIRECTORY ?? "./data/backups");
const migrationsDirectory = resolve("drizzle/sqlite");

function verify(path) {
  const db = new Database(path, { readonly: true, fileMustExist: true });
  try {
    if (db.pragma("integrity_check", { simple: true }) !== "ok") throw new Error("SQLite integrity check failed");
    const hasTable = db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='schema_migrations'").get();
    if (!hasTable) throw new Error("Missing migration history");
    const applied = new Set(db.prepare("SELECT name FROM schema_migrations").all().map((row) => row.name));
    const required = readdirSync(migrationsDirectory).filter((name) => name.endsWith(".sql"));
    if (required.some((name) => !applied.has(name)) || [...applied].some((name) => !required.includes(name))) {
      throw new Error("Backup migration history does not match this application");
    }
  } finally { db.close(); }
}

if (!existsSync(databasePath)) throw new Error(`Database not found: ${databasePath}`);
mkdirSync(backupDirectory, { recursive: true });
const nonce = randomUUID();
const createdAt = new Date().toISOString();
const filename = `topics-engine-${createdAt.replace(/[:.]/g, "-")}-${nonce.slice(0, 8)}.sqlite`;
const destination = join(backupDirectory, filename);
const temporary = join(backupDirectory, `.${filename}.tmp`);
const manifestTemporary = join(backupDirectory, `.${filename}.json.tmp`);
let db;
try {
  db = new Database(databasePath, { readonly: true, fileMustExist: true, timeout: 5000 });
  await db.backup(temporary);
  db.close(); db = undefined;
  verify(temporary);
  const bytes = readFileSync(temporary);
  const record = { filename, createdAt, sizeBytes: bytes.byteLength, sha256: createHash("sha256").update(bytes).digest("hex"), verified: true };
  renameSync(temporary, destination);
  writeFileSync(manifestTemporary, JSON.stringify(record, null, 2), { flag: "wx" });
  renameSync(manifestTemporary, join(backupDirectory, `${filename}.json`));
  appendFileSync(join(backupDirectory, "operations.jsonl"), JSON.stringify({ kind: "backup", status: "success", at: new Date().toISOString(), message: "Scheduled SQLite backup created", details: { sizeBytes: record.sizeBytes } }) + "\\n", { mode: 0o600 });\n  console.log(JSON.stringify(record));
} catch (error) {
  db?.close();
  rmSync(temporary, { force: true });
  rmSync(destination, { force: true });
  rmSync(manifestTemporary, { force: true });
  throw error;
}

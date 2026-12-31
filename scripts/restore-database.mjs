import { createHash, randomUUID } from "node:crypto";
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, renameSync, rmSync, statSync, writeFileSync, readdirSync, fsyncSync, mkdtempSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import Database from "better-sqlite3";

function verify(bytes, migrationsDirectory = resolve(process.cwd(), "drizzle/sqlite")) {
  const temporaryDirectory = mkdtempSync(join(tmpdir(), "topics-restore-check-"));
  const temporary = join(temporaryDirectory, "candidate.sqlite");
  writeFileSync(temporary, bytes, { flag: "wx" });
  let db;
  try {
    db = new Database(temporary, { readonly: true, fileMustExist: true });
    if (db.pragma("integrity_check", { simple: true }) !== "ok") throw new Error("SQLite integrity check failed");
    const hasTable = db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='schema_migrations'").get();
    if (!hasTable) throw new Error("Missing schema_migrations");
    const applied = new Set(db.prepare("SELECT name FROM schema_migrations").all().map((row) => row.name));
    const required = readdirSync(migrationsDirectory).filter((name) => name.endsWith(".sql"));
    const pending = required.filter((name) => !applied.has(name));
    const unknown = [...applied].filter((name) => !required.includes(name));
    if (pending.length || unknown.length) throw new Error(`Migration mismatch (pending=${pending.length}, unknown=${unknown.length})`);
  } finally {
    db?.close();
    rmSync(temporaryDirectory, { recursive: true, force: true });
  }
}

export async function restoreFromFile(sourcePath, databasePath = process.env.SQLITE_DATABASE_PATH ?? "./data/topics.db", backupDirectory = process.env.SQLITE_BACKUP_DIRECTORY ?? "./data/backups") {
  const target = resolve(databasePath);
  const source = resolve(sourcePath);
  if (source === target) throw new Error("Source must not be the live database");
  if (!existsSync(source)) throw new Error("Backup file does not exist");
  const bytes = readFileSync(source);
  verify(bytes);

  mkdirSync(dirname(target), { recursive: true });
  mkdirSync(backupDirectory, { recursive: true });
  const nonce = randomUUID();
  const staged = join(dirname(target), `.restore-${nonce}.sqlite`);
  const rollback = join(dirname(target), `.rollback-${nonce}.sqlite`);
  let moved = false;
  try {
    if (existsSync(target)) {
      const live = new Database(target, { timeout: 5_000 });
      try {
        const result = live.pragma("wal_checkpoint(TRUNCATE)");
        if (Array.isArray(result) && result[0]?.busy) throw new Error("Database is busy. Stop every application worker before restoring.");
        const backupName = `topics-engine-pre-restore-${new Date().toISOString().replace(/[:.]/g, "-")}-${nonce.slice(0, 8)}.sqlite`;
        const backupPath = join(backupDirectory, backupName);
        await live.backup(backupPath);
        const backupBytes = readFileSync(backupPath);
        verify(backupBytes);
        const manifest = { filename: backupName, createdAt: new Date().toISOString(), sizeBytes: backupBytes.byteLength, sha256: createHash("sha256").update(backupBytes).digest("hex"), verified: true };
        writeFileSync(join(backupDirectory, `${backupName}.json`), JSON.stringify(manifest, null, 2), { flag: "wx" });
        console.log(`Pre-restore backup: ${backupPath}`);
      } finally {
        live.close();
      }
    }

    writeFileSync(staged, bytes, { flag: "wx" });
    const fd = openSync(staged, "r");
    try { fsyncSync(fd); } finally { closeSync(fd); }
    verify(readFileSync(staged));

    if (existsSync(target)) {
      renameSync(target, rollback);
      moved = true;
    }
    try {
      renameSync(staged, target);
      rmSync(`${target}-wal`, { force: true });
      rmSync(`${target}-shm`, { force: true });
    } catch (error) {
      if (moved) { renameSync(rollback, target); moved = false; }
      throw error;
    }
    if (moved) { rmSync(rollback, { force: true }); moved = false; }
    console.log(`Restore completed: ${target} (${statSync(target).size} bytes)`);
  } finally {
    rmSync(staged, { force: true });
    if (moved && existsSync(rollback) && !existsSync(target)) renameSync(rollback, target);
  }
}

const invoked = process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url));
if (invoked) {
  const source = process.argv[2];
  if (!source) {
    console.error("Usage: pnpm db:restore -- /absolute/path/to/verified-backup.sqlite");
    process.exitCode = 2;
  } else {
    try {
      await restoreFromFile(source);
    } catch (error) {
      console.error(`Restore failed: ${error instanceof Error ? error.message : "unknown error"}`);
      process.exitCode = 1;
    }
  }
}

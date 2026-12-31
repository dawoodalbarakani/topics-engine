import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import Database from "better-sqlite3";

const directory = resolve(process.env.SQLITE_BACKUP_DIRECTORY ?? "./data/backups");
const migrationsDirectory = resolve("drizzle/sqlite");
const temporaryDirectory = mkdtempSync(join(tmpdir(), "topics-restore-drill-"));
let result;
try {
  const manifests = (await import("node:fs")).readdirSync(directory)
    .filter((name) => name.startsWith("topics-engine-") && name.endsWith(".sqlite.json"));
  const candidates = manifests.flatMap((name) => {
    try {
      const manifest = JSON.parse(readFileSync(join(directory, name), "utf8"));
      if (name !== manifest.filename + ".json" || typeof manifest.filename !== "string" ||
          !manifest.filename.startsWith("topics-engine-") || !manifest.filename.endsWith(".sqlite") ||
          manifest.filename.includes("/") || manifest.filename.includes("\\\\")) return [];
      const bytes = readFileSync(join(directory, manifest.filename));
      if (bytes.byteLength !== manifest.sizeBytes || createHash("sha256").update(bytes).digest("hex") !== manifest.sha256) return [];
      return [{ manifest, bytes }];
    } catch { return []; }
  }).sort((a, b) => b.manifest.createdAt.localeCompare(a.manifest.createdAt));
  if (!candidates.length) throw new Error("No checksum-valid backup is available for restore testing");
  const selected = candidates[0];
  const restoredPath = join(temporaryDirectory, "restored.sqlite");
  const { writeFileSync } = await import("node:fs");
  writeFileSync(restoredPath, selected.bytes, { flag: "wx" });
  const db = new Database(restoredPath, { readonly: true, fileMustExist: true });
  try {
    if (db.pragma("integrity_check", { simple: true }) !== "ok") throw new Error("Temporary restore integrity check failed");
    const hasHistory = db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='schema_migrations'").get();
    if (!hasHistory) throw new Error("Temporary restore has no migration history");
    const applied = new Set(db.prepare("SELECT name FROM schema_migrations").all().map((row) => row.name));
    const required = (await import("node:fs")).readdirSync(migrationsDirectory).filter((name) => name.endsWith(".sql"));
    if (required.some((name) => !applied.has(name)) || [...applied].some((name) => !required.includes(name))) {
      throw new Error("Temporary restore migration compatibility check failed");
    }
    result = { status: "success", backup: selected.manifest.filename, sizeBytes: selected.bytes.byteLength, integrity: "ok", migrations: applied.size };
  } finally { db.close(); }
  console.log(JSON.stringify(result));
} catch (error) {
  console.error(error instanceof Error ? error.message : "Restore test failed");
  process.exitCode = 1;
} finally {
  rmSync(temporaryDirectory, { recursive: true, force: true });
}

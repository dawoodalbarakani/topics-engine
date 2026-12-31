import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import Database from "better-sqlite3";

export interface DatabaseHealth {
  status: "ready" | "not_ready";
  engine: "sqlite";
  exists: boolean;
  integrity: "ok" | "failed" | "unknown";
  migrations: { applied: number; total: number; pending: number };
}

export function getDatabaseHealth(
  databasePath = process.env.SQLITE_DATABASE_PATH ?? "./data/topics.db",
): DatabaseHealth {
  const migrationsDirectory = resolve(process.cwd(), "drizzle/sqlite");
  const migrationFiles = readdirSync(migrationsDirectory).filter((file) => file.endsWith(".sql"));
  const base = {
    engine: "sqlite" as const,
    exists: existsSync(databasePath),
    integrity: "unknown" as const,
    migrations: { applied: 0, total: migrationFiles.length, pending: migrationFiles.length },
  };

  if (!base.exists) return { ...base, status: "not_ready" };

  let database: Database.Database | undefined;
  try {
    database = new Database(databasePath, { readonly: true, fileMustExist: true, timeout: 2_000 });
    const hasMigrationTable = database.prepare(
      "SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'schema_migrations'",
    ).get();
    if (!hasMigrationTable) return { ...base, status: "not_ready" };

    const appliedNames = new Set(
      (database.prepare("SELECT name FROM schema_migrations").all() as Array<{ name: string }>).map((row) => row.name),
    );
    const applied = appliedNames.size;
    const pending = migrationFiles.filter((file) => !appliedNames.has(file)).length;
    const integrity = database.pragma("integrity_check", { simple: true }) === "ok" ? "ok" : "failed";
    return {
      ...base,
      status: integrity === "ok" && pending === 0 ? "ready" : "not_ready",
      integrity,
      migrations: { applied, total: migrationFiles.length, pending },
    };
  } catch {
    return { ...base, status: "not_ready", integrity: "failed" };
  } finally {
    database?.close();
  }
}

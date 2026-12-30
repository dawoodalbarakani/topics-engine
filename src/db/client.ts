import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { sqliteSchema } from "./schema/sqlite";
import { runMigrations } from "./migrate.mjs";

export function createSqliteDatabase(path = process.env.SQLITE_DATABASE_PATH ?? "./data/topics.db") {
  if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
  if (path !== ":memory:") runMigrations(path);
  const sqlite = new Database(path);
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");
  return drizzle(sqlite, { schema: sqliteSchema });
}

// The application has one supported storage engine: SQLite.
export const createDatabase = createSqliteDatabase;

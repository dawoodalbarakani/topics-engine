import Database from "better-sqlite3";
import { drizzle as drizzleSqlite } from "drizzle-orm/better-sqlite3";
import { drizzle as drizzlePostgres } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { sqliteSchema } from "./schema/sqlite";
import { postgresSchema } from "./schema/postgres";

export function createSqliteDatabase(path = process.env.SQLITE_DATABASE_PATH ?? "./data/topics.db") {
  const sqlite = new Database(path);
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");
  return drizzleSqlite(sqlite, { schema: sqliteSchema });
}

export function createPostgresDatabase(url = process.env.DATABASE_URL) {
  if (!url) throw new Error("DATABASE_URL is required when DATABASE_PROVIDER=postgres");
  const client = postgres(url, { max: 10, prepare: false });
  return drizzlePostgres(client, { schema: postgresSchema });
}

export function createDatabase() {
  if (process.env.DATABASE_PROVIDER === "postgres") return createPostgresDatabase();
  return createSqliteDatabase();
}

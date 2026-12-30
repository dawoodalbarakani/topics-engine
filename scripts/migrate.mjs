import { mkdirSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import Database from "better-sqlite3";

export function runMigrations(databasePath = process.env.SQLITE_DATABASE_PATH ?? "./data/topics.db") {
  if (databasePath !== ":memory:") mkdirSync(dirname(databasePath), { recursive: true });
  const database = new Database(databasePath);
  database.pragma("journal_mode = WAL");
  database.pragma("foreign_keys = ON");
  database.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      name TEXT PRIMARY KEY NOT NULL,
      applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);

  const migrationsDirectory = resolve("drizzle/sqlite");
  const migrations = readdirSync(migrationsDirectory)
    .filter((file) => file.endsWith(".sql"))
    .sort();
  const applied = new Set(
    database.prepare("SELECT name FROM schema_migrations").all().map((row) => row.name),
  );

  const pending = migrations.filter((name) => !applied.has(name));
  for (const name of pending) {
    const sql = readFileSync(join(migrationsDirectory, name), "utf8");
    const apply = database.transaction(() => {
      database.exec(sql);
      database.prepare("INSERT INTO schema_migrations (name) VALUES (?)").run(name);
    });
    apply();
  }

  const result = { applied: pending, total: migrations.length };
  database.close();
  return result;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const result = runMigrations();
  process.stdout.write(`SQLite migrations: ${result.applied.length} applied, ${result.total} total.\\n`);
}

import { mkdirSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import Database from "better-sqlite3";

export function runMigrations(databasePath = process.env.SQLITE_DATABASE_PATH ?? "./data/topics.db") {
  if (databasePath !== ":memory:") mkdirSync(dirname(databasePath), { recursive: true });
  const database = new Database(databasePath);
  try {
    database.pragma("journal_mode = WAL");
    database.pragma("foreign_keys = ON");
    database.exec(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        name TEXT PRIMARY KEY NOT NULL,
        applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);

    const migrationsDirectory = resolve(process.cwd(), "drizzle/sqlite");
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
        const statements = sql.split(";").map((statement) => statement.trim()).filter(Boolean);
        for (const statement of statements) {
          const addColumn = statement.match(/^ALTER\\s+TABLE\\s+([A-Za-z_][A-Za-z0-9_]*)\\s+ADD\\s+COLUMN\\s+([A-Za-z_][A-Za-z0-9_]*)/iu);
          if (addColumn) {
            const [, tableName, columnName] = addColumn;
            const columns = database.prepare('PRAGMA table_info("' + tableName + '")').all();
            if (columns.some((column) => column.name === columnName)) continue;
          }
          database.exec(statement);
        }
        database.prepare("INSERT INTO schema_migrations (name) VALUES (?)").run(name);
      });
      apply();
    }
    return { applied: pending, total: migrations.length };
  } finally {
    database.close();
  }
}

import { mkdirSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import Database from "better-sqlite3";

export function runMigrations(databasePath = process.env.SQLITE_DATABASE_PATH ?? "./data/topics.db") {
  if (databasePath !== ":memory:") mkdirSync(dirname(databasePath), { recursive: true });
  const database = new Database(databasePath, { timeout: 10_000 });
  try {
    database.pragma("journal_mode = WAL");
    database.pragma("foreign_keys = ON");
    database.exec(\`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        name TEXT PRIMARY KEY NOT NULL,
        applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    \`);

    // Resolve from the project root. Next.js starts with the repository root as cwd.
    const migrationsDirectory = resolve(process.cwd(), "drizzle/sqlite");
    const migrations = readdirSync(migrationsDirectory)
      .filter((file) => file.endsWith(".sql"))
      .sort();

    // Acquire the write lock before reading applied migrations. This prevents
    // two app workers from both deciding to apply the same migration.
    const applyPending = database.transaction(() => {
      const applied = new Set(
        database.prepare("SELECT name FROM schema_migrations").all().map((row) => row.name),
      );
      const pending = migrations.filter((name) => !applied.has(name));

      for (const name of pending) {
        const sql = readFileSync(join(migrationsDirectory, name), "utf8");
        const addColumn = sql.match(/^\\s*(ALTER\\s+TABLE\\s+([A-Za-z_][A-Za-z0-9_]*)\\s+ADD\\s+COLUMN\\s+([A-Za-z_][A-Za-z0-9_]*)(?:\\s+[^;]*)?;)/iu);
        let migrationSql = sql;
        if (addColumn) {
          const [, alterStatement, tableName, columnName] = addColumn;
          const columns = database.prepare('PRAGMA table_info("' + tableName + '")').all();
          if (columns.some((column) => column.name === columnName)) {
            migrationSql = sql.slice(alterStatement.length);
          }
        }
        if (migrationSql.trim()) database.exec(migrationSql);
        database.prepare("INSERT INTO schema_migrations (name) VALUES (?)").run(name);
      }
      return pending;
    });

    const applied = applyPending.immediate();
    return { applied, total: migrations.length };
  } finally {
    database.close();
  }
}

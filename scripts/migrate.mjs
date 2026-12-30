import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import { runMigrations } from "../src/db/migrate.mjs";

export { runMigrations };

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const result = runMigrations();
  process.stdout.write(`SQLite migrations: ${result.applied.length} applied, ${result.total} total.\n`);
}

export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;

  // Fail startup rather than serving requests against a missing or outdated schema.
  const { runMigrations } = await import("./src/db/migrate.mjs");
  const result = runMigrations();
  console.info(
    `[database] SQLite ready: ${result.applied.length} migration(s) applied; ${result.total} total.`,
  );
}

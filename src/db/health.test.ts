import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { runMigrations } from "./migrate.mjs";
import { getDatabaseHealth } from "./health";

const directories: string[] = [];

afterEach(() => {
  for (const directory of directories.splice(0)) rmSync(directory, { recursive: true, force: true });
});

describe("SQLite database health", () => {
  it("reports a missing database as not ready without creating it", () => {
    const directory = mkdtempSync(join(tmpdir(), "topics-health-"));
    directories.push(directory);
    const path = join(directory, "missing", "topics.db");
    const health = getDatabaseHealth(path);
    expect(health.status).toBe("not_ready");
    expect(health.exists).toBe(false);
  });

  it("reports a fully migrated and integral database as ready", () => {
    const directory = mkdtempSync(join(tmpdir(), "topics-health-"));
    directories.push(directory);
    const path = join(directory, "topics.db");
    runMigrations(path);
    const health = getDatabaseHealth(path);
    expect(health).toMatchObject({
      status: "ready",
      engine: "sqlite",
      exists: true,
      integrity: "ok",
      migrations: { applied: health.migrations.total, total: health.migrations.total, pending: 0 },
    });
  });
});

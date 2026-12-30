import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import Database from "better-sqlite3";
import { afterEach, describe, expect, it } from "vitest";

const temporaryDirectories = [];

afterEach(() => {
  for (const directory of temporaryDirectories.splice(0)) rmSync(directory, { recursive: true, force: true });
});

describe("SQLite migration runner", () => {
  it("creates the full initial schema and is safe to run twice", () => {
    const directory = mkdtempSync(join(tmpdir(), "topics-engine-"));
    temporaryDirectories.push(directory);
    const databasePath = join(directory, "nested", "topics.db");
    const first = spawnSync(process.execPath, ["scripts/migrate.mjs"], {
      cwd: process.cwd(),
      env: { ...process.env, SQLITE_DATABASE_PATH: databasePath },
      encoding: "utf8",
    });
    expect(first.status, first.stderr).toBe(0);
    expect(first.stdout).toContain("1 applied, 1 total");

    const second = spawnSync(process.execPath, ["scripts/migrate.mjs"], {
      cwd: process.cwd(),
      env: { ...process.env, SQLITE_DATABASE_PATH: databasePath },
      encoding: "utf8",
    });
    expect(second.status, second.stderr).toBe(0);
    expect(second.stdout).toContain("0 applied, 1 total");

    const database = new Database(databasePath);
    const tables = database.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all()
      .map((row) => row.name);
    expect(tables).toEqual(expect.arrayContaining([
      "topics", "topic_names", "topic_aliases", "taxonomies", "taxonomy_nodes", "taxonomy_node_topics",
    ]));
    database.close();
  });
});

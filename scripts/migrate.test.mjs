import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawn, spawnSync } from "node:child_process";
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
    expect(first.stdout).toContain("9 applied, 9 total");

    const second = spawnSync(process.execPath, ["scripts/migrate.mjs"], {
      cwd: process.cwd(),
      env: { ...process.env, SQLITE_DATABASE_PATH: databasePath },
      encoding: "utf8",
    });
    expect(second.status, second.stderr).toBe(0);
    expect(second.stdout).toContain("0 applied, 9 total");

    const database = new Database(databasePath);
    const tables = database.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all()
      .map((row) => row.name);
    expect(tables).toEqual(expect.arrayContaining([
      "topics", "topic_names", "topic_aliases", "taxonomies", "taxonomy_nodes", "taxonomy_node_topics",
      "ontologies", "ontology_concepts", "ontology_relation_types", "ontology_relations",
      "ontology_evidence_sources", "ontology_relation_evidence", "ontology_audit_log",
      "quran_sources", "quran_surahs", "quran_ayahs", "quran_words", "topic_ayahs",
      "quran_word_ngrams", "quran_word_ngram_occurrences", "legacy_topic_records",
    ]));
    const relationColumns = database.prepare("PRAGMA table_info(ontology_relations)").all().map((row) => row.name);
    expect(relationColumns).toContain("review_status");
    const auditTriggers = database.prepare("SELECT name FROM sqlite_master WHERE type = 'trigger' AND name LIKE 'ontology_audit_log_no_%'").all();
    expect(auditTriggers).toHaveLength(2);
    database.prepare("INSERT INTO ontologies (id, name, created_at, updated_at) VALUES (?, ?, ?, ?)").run("audit-test", "Audit test", 1, 1);
    database.prepare("INSERT INTO ontology_audit_log (id, ontology_id, resource_type, resource_id, action, actor, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)").run("audit-1", "audit-test", "relation", "r1", "created", "test", 1);
    expect(() => database.prepare("UPDATE ontology_audit_log SET action = 'tampered' WHERE id = 'audit-1'").run()).toThrow("immutable");
    expect(() => database.prepare("DELETE FROM ontology_audit_log WHERE id = 'audit-1'").run()).toThrow("immutable");
    database.close();
  });
});


describe("SQLite migration concurrency", () => {
  it("serializes simultaneous first-start migrations without duplicate DDL", async () => {
    const directory = mkdtempSync(join(tmpdir(), "topics-engine-race-"));
    temporaryDirectories.push(directory);
    const databasePath = join(directory, "data", "topics.db");
    const run = () => new Promise((resolve, reject) => {
      const child = spawn(process.execPath, ["scripts/migrate.mjs"], {
        cwd: process.cwd(),
        env: { ...process.env, SQLITE_DATABASE_PATH: databasePath },
        stdio: ["ignore", "pipe", "pipe"],
      });
      let stdout = "";
      let stderr = "";
      child.stdout.setEncoding("utf8").on("data", (chunk) => { stdout += chunk; });
      child.stderr.setEncoding("utf8").on("data", (chunk) => { stderr += chunk; });
      child.on("error", reject);
      child.on("close", (code) => code === 0
        ? resolve({ stdout, stderr })
        : reject(new Error(stderr || "Migration process failed")));
    });

    const results = await Promise.all([run(), run()]);
    expect(results.map((result) => result.stdout).join(" ")).toContain("9 applied, 9 total");
    expect(results.map((result) => result.stdout).join(" ")).toContain("0 applied, 9 total");

    const database = new Database(databasePath);
    const migrationCount = database.prepare("SELECT COUNT(*) AS count FROM schema_migrations").get().count;
    expect(migrationCount).toBe(9);
    expect(database.prepare("PRAGMA integrity_check").get().integrity_check).toBe("ok");
    database.close();
  });
});

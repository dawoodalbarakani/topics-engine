import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { afterEach, describe, expect, it } from "vitest";
import { createTopic } from "../domain/topic";
import { createSqliteTopicRepository } from "./topic-repository";
import { sqliteSchema } from "./schema/sqlite";

const connections: Database.Database[] = [];

function setup() {
  const sqlite = new Database(":memory:");
  connections.push(sqlite);
  sqlite.pragma("foreign_keys = ON");
  sqlite.exec(`
    CREATE TABLE topics (
      id TEXT PRIMARY KEY NOT NULL,
      status TEXT NOT NULL DEFAULT 'draft',
      description TEXT,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL,
      archived_at INTEGER
    );
    CREATE TABLE topic_names (
      id TEXT PRIMARY KEY NOT NULL,
      topic_id TEXT NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
      language TEXT NOT NULL,
      value TEXT NOT NULL,
      preferred INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL
    );
    CREATE UNIQUE INDEX topic_names_preferred_unique
      ON topic_names(topic_id, language) WHERE preferred = 1;
    CREATE TABLE topic_aliases (
      id TEXT PRIMARY KEY NOT NULL,
      topic_id TEXT NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
      language TEXT NOT NULL,
      value TEXT NOT NULL,
      kind TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      UNIQUE(topic_id, language, value)
    );
  `);
  const db = drizzle(sqlite, { schema: sqliteSchema });
  return createSqliteTopicRepository(db);
}

afterEach(() => {
  for (const connection of connections.splice(0)) connection.close();
});

describe("SQLite TopicRepository", () => {
  it("persists and reconstructs topic identity, names, and aliases", () => {
    const repository = setup();
    const topic = createTopic({
      id: "legacy-topic-42",
      name: "Climate Change",
      language: "en",
      description: "Long-term shifts in temperatures and weather patterns.",
      now: new Date("2026-12-30T00:00:00.000Z"),
    });

    repository.create({
      ...topic,
      names: [...topic.names, { language: "ar", value: "تغير المناخ", preferred: true }],
      aliases: [{ language: "en", value: "Global warming", kind: "synonym" }],
    });

    expect(repository.findById(topic.id)).toMatchObject({
      id: "legacy-topic-42",
      status: "draft",
      names: [
        { language: "en", value: "Climate Change", preferred: true },
        { language: "ar", value: "تغير المناخ", preferred: true },
      ],
      aliases: [{ language: "en", value: "Global warming", kind: "synonym" }],
    });
  });

  it("returns null for an unknown topic", () => {
    expect(setup().findById("missing")).toBeNull();
  });

  it("rolls back the aggregate when a child record violates a constraint", () => {
    const repository = setup();
    const topic = createTopic({ id: "topic-rollback", name: "Example", language: "en" });

    expect(() => repository.create({
      ...topic,
      names: [
        { language: "en", value: "Example", preferred: true },
        { language: "en", value: "Example 2", preferred: true },
      ],
    })).toThrow();

    expect(repository.findById(topic.id)).toBeNull();
  });
});

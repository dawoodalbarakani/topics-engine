import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { afterEach, describe, expect, it } from "vitest";
import { createTaxonomy, createTaxonomyNode } from "../domain/taxonomy";
import { createTopic } from "../domain/topic";
import { createSqliteTaxonomyRepository } from "./taxonomy-repository";
import { sqliteSchema } from "./schema/sqlite";

const connections: Database.Database[] = [];

function setup() {
  const sqlite = new Database(":memory:");
  connections.push(sqlite);
  sqlite.pragma("foreign_keys = ON");
  sqlite.exec(`
    CREATE TABLE topics (
      id TEXT PRIMARY KEY NOT NULL, status TEXT NOT NULL, description TEXT,
      created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL, archived_at INTEGER
    );
    CREATE TABLE taxonomies (
      id TEXT PRIMARY KEY NOT NULL, name TEXT NOT NULL, description TEXT,
      status TEXT NOT NULL DEFAULT 'draft', created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
    );
    CREATE TABLE taxonomy_nodes (
      id TEXT PRIMARY KEY NOT NULL, taxonomy_id TEXT NOT NULL REFERENCES taxonomies(id) ON DELETE CASCADE,
      parent_id TEXT, name TEXT NOT NULL, description TEXT, position INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL,
      UNIQUE(taxonomy_id, id),
      FOREIGN KEY(taxonomy_id, parent_id) REFERENCES taxonomy_nodes(taxonomy_id, id),
      CHECK(parent_id IS NULL OR parent_id <> id), CHECK(position >= 0)
    );
    CREATE TABLE taxonomy_node_topics (
      id TEXT PRIMARY KEY NOT NULL, node_id TEXT NOT NULL REFERENCES taxonomy_nodes(id) ON DELETE CASCADE,
      topic_id TEXT NOT NULL REFERENCES topics(id) ON DELETE RESTRICT, created_at INTEGER NOT NULL,
      UNIQUE(node_id, topic_id)
    );
  `);
  const db = drizzle(sqlite, { schema: sqliteSchema });
  return { sqlite, repository: createSqliteTaxonomyRepository(db) };
}

afterEach(() => {
  for (const connection of connections.splice(0)) connection.close();
});

describe("SQLite TaxonomyRepository", () => {
  it("persists independent taxonomy schemes and ordered hierarchical nodes", () => {
    const { repository } = setup();
    const taxonomy = createTaxonomy({ id: "scheme-a", name: "Subject index" });
    repository.createTaxonomy(taxonomy);
    const root = createTaxonomyNode({ id: "root", taxonomyId: taxonomy.id, name: "Science" });
    const child = createTaxonomyNode({
      id: "physics", taxonomyId: taxonomy.id, parentId: root.id, name: "Physics", position: 3,
    });
    repository.createNode(root);
    repository.createNode(child);
    expect(repository.listNodes(taxonomy.id)).toMatchObject([
      { id: "root", parentId: null },
      { id: "physics", parentId: "root", position: 3 },
    ]);
  });

  it("rejects a parent node from another taxonomy", () => {
    const { repository } = setup();
    repository.createTaxonomy(createTaxonomy({ id: "scheme-a", name: "A" }));
    repository.createTaxonomy(createTaxonomy({ id: "scheme-b", name: "B" }));
    repository.createNode(createTaxonomyNode({ id: "root-b", taxonomyId: "scheme-b", name: "Root" }));
    expect(() => repository.createNode(createTaxonomyNode({
      id: "child-a", taxonomyId: "scheme-a", parentId: "root-b", name: "Child",
    }))).toThrow("Parent node must belong to the same taxonomy");
  });

  it("assigns a topic to a node and prevents duplicate placement in the same node", () => {
    const { repository } = setup();
    const now = new Date();
    repository.createTaxonomy(createTaxonomy({ id: "scheme-a", name: "A" }));
    repository.createNode(createTaxonomyNode({ id: "root", taxonomyId: "scheme-a", name: "Root" }));
    const topic = createTopic({ id: "topic-1", name: "Climate", language: "en" });
    const sqlite = connections[connections.length - 1];
    sqlite.prepare(`INSERT INTO topics (id, status, created_at, updated_at) VALUES (?, ?, ?, ?)`)
      .run(topic.id, topic.status, topic.createdAt.getTime(), topic.updatedAt.getTime());
    repository.assignTopic("root", topic.id);
    expect(repository.listAssignedTopicIds("root")).toEqual([topic.id]);
    expect(() => repository.assignTopic("root", topic.id)).toThrow();
    repository.unassignTopic("root", topic.id);
    expect(repository.listAssignedTopicIds("root")).toEqual([]);
    expect(now).toBeInstanceOf(Date);
  });
});

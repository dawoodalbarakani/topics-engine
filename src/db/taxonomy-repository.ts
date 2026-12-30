import { and, asc, eq } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import type { Taxonomy, TaxonomyNode } from "../domain/taxonomy";
import { TopicDomainError } from "../domain/topic";
import { createSqliteDatabase } from "./client";
import { sqliteSchema } from "./schema/sqlite";

type SqliteDatabase = ReturnType<typeof createSqliteDatabase>;

export interface TaxonomyRepository {
  createTaxonomy(taxonomy: Taxonomy): void;
  findTaxonomy(id: string): Taxonomy | null;
  listTaxonomies(): Taxonomy[];
  createNode(node: TaxonomyNode): void;
  findNode(id: string): TaxonomyNode | null;
  listNodes(taxonomyId: string): TaxonomyNode[];
  updateNode(node: TaxonomyNode): void;
  assignTopic(nodeId: string, topicId: string): void;
  unassignTopic(nodeId: string, topicId: string): void;
  listAssignedTopicIds(nodeId: string): string[];
}

function mapNode(record: typeof sqliteSchema.taxonomyNodes.$inferSelect): TaxonomyNode {
  return {
    id: record.id,
    taxonomyId: record.taxonomyId,
    parentId: record.parentId,
    name: record.name,
    description: record.description,
    position: record.position,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

export function createSqliteTaxonomyRepository(db: SqliteDatabase): TaxonomyRepository {
  return {
    createTaxonomy(taxonomy) {
      db.insert(sqliteSchema.taxonomies).values({
        id: taxonomy.id, name: taxonomy.name, description: taxonomy.description,
        status: taxonomy.status, createdAt: taxonomy.createdAt, updatedAt: taxonomy.updatedAt,
      }).run();
    },

    findTaxonomy(id) {
      const record = db.select().from(sqliteSchema.taxonomies)
        .where(eq(sqliteSchema.taxonomies.id, id)).get();
      return record ? {
        id: record.id, name: record.name, description: record.description, status: record.status,
        createdAt: record.createdAt, updatedAt: record.updatedAt,
      } : null;
    },

    listTaxonomies() {
      return db.select().from(sqliteSchema.taxonomies)
        .orderBy(asc(sqliteSchema.taxonomies.name)).all().map((record) => ({
          id: record.id, name: record.name, description: record.description, status: record.status,
          createdAt: record.createdAt, updatedAt: record.updatedAt,
        }));
    },

    createNode(node) {
      if (!this.findTaxonomy(node.taxonomyId)) throw new TopicDomainError("Taxonomy was not found");
      if (node.parentId) {
        const parent = this.findNode(node.parentId);
        if (!parent || parent.taxonomyId !== node.taxonomyId) {
          throw new TopicDomainError("Parent node must belong to the same taxonomy");
        }
      }
      db.insert(sqliteSchema.taxonomyNodes).values({
        id: node.id, taxonomyId: node.taxonomyId, parentId: node.parentId,
        name: node.name, description: node.description, position: node.position,
        createdAt: node.createdAt, updatedAt: node.updatedAt,
      }).run();
    },

    findNode(id) {
      const record = db.select().from(sqliteSchema.taxonomyNodes)
        .where(eq(sqliteSchema.taxonomyNodes.id, id)).get();
      return record ? mapNode(record) : null;
    },

    listNodes(taxonomyId) {
      return db.select().from(sqliteSchema.taxonomyNodes)
        .where(eq(sqliteSchema.taxonomyNodes.taxonomyId, taxonomyId))
        .orderBy(asc(sqliteSchema.taxonomyNodes.position), asc(sqliteSchema.taxonomyNodes.name))
        .all().map(mapNode);
    },

    updateNode(node) {
      db.update(sqliteSchema.taxonomyNodes).set({
        parentId: node.parentId, name: node.name, description: node.description,
        position: node.position, updatedAt: node.updatedAt,
      }).where(and(
        eq(sqliteSchema.taxonomyNodes.id, node.id),
        eq(sqliteSchema.taxonomyNodes.taxonomyId, node.taxonomyId),
      )).run();
    },

    assignTopic(nodeId, topicId) {
      if (!this.findNode(nodeId)) throw new TopicDomainError("Taxonomy node was not found");
      if (!db.select({ id: sqliteSchema.topics.id }).from(sqliteSchema.topics)
        .where(eq(sqliteSchema.topics.id, topicId)).get()) {
        throw new TopicDomainError("Topic was not found");
      }
      db.insert(sqliteSchema.taxonomyNodeTopics).values({
        id: randomUUID(), nodeId, topicId, createdAt: new Date(),
      }).run();
    },

    unassignTopic(nodeId, topicId) {
      db.delete(sqliteSchema.taxonomyNodeTopics).where(and(
        eq(sqliteSchema.taxonomyNodeTopics.nodeId, nodeId),
        eq(sqliteSchema.taxonomyNodeTopics.topicId, topicId),
      )).run();
    },

    listAssignedTopicIds(nodeId) {
      return db.select({ topicId: sqliteSchema.taxonomyNodeTopics.topicId })
        .from(sqliteSchema.taxonomyNodeTopics)
        .where(eq(sqliteSchema.taxonomyNodeTopics.nodeId, nodeId))
        .all().map((record) => record.topicId);
    },
  };
}

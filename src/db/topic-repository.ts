import { count, desc, eq } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import type { Topic, TopicStatus } from "../domain/topic";
import { sqliteSchema } from "./schema/sqlite";
import type { createSqliteDatabase } from "./client";

type SqliteDatabase = ReturnType<typeof createSqliteDatabase>;

export interface TopicListOptions {
  status?: TopicStatus;
  limit: number;
  offset: number;
}

export interface TopicRepository {
  create(topic: Topic): void;
  update(topic: Topic): void;
  findById(id: string): Topic | null;
  list(options: TopicListOptions): { items: Topic[]; total: number };
}

export function createSqliteTopicRepository(db: SqliteDatabase): TopicRepository {
  function readTopic(id: string): Topic | null {
    const record = db.select().from(sqliteSchema.topics).where(eq(sqliteSchema.topics.id, id)).get();
    if (!record) return null;
    const names = db.select().from(sqliteSchema.topicNames)
      .where(eq(sqliteSchema.topicNames.topicId, id)).all();
    const aliases = db.select().from(sqliteSchema.topicAliases)
      .where(eq(sqliteSchema.topicAliases.topicId, id)).all();
    return {
      id: record.id,
      status: record.status,
      description: record.description,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
      archivedAt: record.archivedAt,
      names: names.map(({ language, value, preferred }) => ({ language, value, preferred })),
      aliases: aliases.map(({ language, value, kind }) => ({ language, value, kind })),
    };
  }

  return {
    create(topic) {
      db.transaction((tx) => {
        tx.insert(sqliteSchema.topics).values({
          id: topic.id,
          status: topic.status,
          description: topic.description,
          createdAt: topic.createdAt,
          updatedAt: topic.updatedAt,
          archivedAt: topic.archivedAt,
        }).run();
        if (topic.names.length) {
          tx.insert(sqliteSchema.topicNames).values(topic.names.map((name) => ({
            id: randomUUID(), topicId: topic.id, language: name.language,
            value: name.value, preferred: name.preferred, createdAt: topic.createdAt,
          }))).run();
        }
        if (topic.aliases.length) {
          tx.insert(sqliteSchema.topicAliases).values(topic.aliases.map((alias) => ({
            id: randomUUID(), topicId: topic.id, language: alias.language,
            value: alias.value, kind: alias.kind, createdAt: topic.createdAt,
          }))).run();
        }
      });
    },

    update(topic) {
      db.update(sqliteSchema.topics).set({
        status: topic.status,
        description: topic.description,
        updatedAt: topic.updatedAt,
        archivedAt: topic.archivedAt,
      }).where(eq(sqliteSchema.topics.id, topic.id)).run();
    },

    findById: readTopic,

    list(options) {
      const condition = options.status ? eq(sqliteSchema.topics.status, options.status) : undefined;
      const records = db.select().from(sqliteSchema.topics)
        .where(condition)
        .orderBy(desc(sqliteSchema.topics.updatedAt))
        .limit(options.limit)
        .offset(options.offset)
        .all();
      const total = db.select({ value: count() }).from(sqliteSchema.topics)
        .where(condition).get()?.value ?? 0;
      return { items: records.map((record) => readTopic(record.id)!).filter(Boolean), total };
    },
  };
}

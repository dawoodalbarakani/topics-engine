import { eq } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import type { Topic } from "../domain/topic";
import { sqliteSchema } from "./schema/sqlite";
import type { createSqliteDatabase } from "./client";

type SqliteDatabase = ReturnType<typeof createSqliteDatabase>;

export interface TopicRepository {
  create(topic: Topic): void;
  findById(id: string): Topic | null;
}

export function createSqliteTopicRepository(db: SqliteDatabase): TopicRepository {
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
            id: randomUUID(),
            topicId: topic.id,
            language: name.language,
            value: name.value,
            preferred: name.preferred,
            createdAt: topic.createdAt,
          }))).run();
        }

        if (topic.aliases.length) {
          tx.insert(sqliteSchema.topicAliases).values(topic.aliases.map((alias) => ({
            id: randomUUID(),
            topicId: topic.id,
            language: alias.language,
            value: alias.value,
            kind: alias.kind,
            createdAt: topic.createdAt,
          }))).run();
        }
      });
    },

    findById(id) {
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
    },
  };
}

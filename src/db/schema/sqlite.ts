import { sql } from "drizzle-orm";
import { integer, sqliteTable, text, uniqueIndex, index } from "drizzle-orm/sqlite-core";

export const topics = sqliteTable(
  "topics",
  {
    id: text("id").primaryKey(),
    status: text("status", { enum: ["draft", "active", "archived"] }).notNull().default("draft"),
    description: text("description"),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
    archivedAt: integer("archived_at", { mode: "timestamp_ms" }),
  },
  (table) => [
    index("topics_status_idx").on(table.status),
    index("topics_updated_at_idx").on(table.updatedAt),
  ],
);

export const topicNames = sqliteTable(
  "topic_names",
  {
    id: text("id").primaryKey(),
    topicId: text("topic_id").notNull().references(() => topics.id, { onDelete: "cascade" }),
    language: text("language").notNull(),
    value: text("value").notNull(),
    preferred: integer("preferred", { mode: "boolean" }).notNull().default(false),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [
    index("topic_names_topic_id_idx").on(table.topicId),
    index("topic_names_language_idx").on(table.language),
    uniqueIndex("topic_names_preferred_unique")
      .on(table.topicId, table.language)
      .where(sql`${table.preferred} = 1`),
  ],
);

export const topicAliases = sqliteTable(
  "topic_aliases",
  {
    id: text("id").primaryKey(),
    topicId: text("topic_id").notNull().references(() => topics.id, { onDelete: "cascade" }),
    language: text("language").notNull(),
    value: text("value").notNull(),
    kind: text("kind", { enum: ["synonym", "abbreviation", "transliteration", "historical", "other"] }).notNull(),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [
    index("topic_aliases_topic_id_idx").on(table.topicId),
    uniqueIndex("topic_aliases_identity_unique").on(table.topicId, table.language, table.value),
  ],
);

export const sqliteSchema = { topics, topicNames, topicAliases };

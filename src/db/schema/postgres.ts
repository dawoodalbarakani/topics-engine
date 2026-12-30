import { sql } from "drizzle-orm";
import { boolean, index, pgTable, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";

export const topics = pgTable(
  "topics",
  {
    id: text("id").primaryKey(),
    status: text("status", { enum: ["draft", "active", "archived"] }).notNull().default("draft"),
    description: text("description"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull(),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
  },
  (table) => [
    index("topics_status_idx").on(table.status),
    index("topics_updated_at_idx").on(table.updatedAt),
  ],
);

export const topicNames = pgTable(
  "topic_names",
  {
    id: text("id").primaryKey(),
    topicId: text("topic_id").notNull().references(() => topics.id, { onDelete: "cascade" }),
    language: text("language").notNull(),
    value: text("value").notNull(),
    preferred: boolean("preferred").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
  },
  (table) => [
    index("topic_names_topic_id_idx").on(table.topicId),
    index("topic_names_language_idx").on(table.language),
    uniqueIndex("topic_names_preferred_unique")
      .on(table.topicId, table.language)
      .where(sql`${table.preferred} = true`),
  ],
);

export const topicAliases = pgTable(
  "topic_aliases",
  {
    id: text("id").primaryKey(),
    topicId: text("topic_id").notNull().references(() => topics.id, { onDelete: "cascade" }),
    language: text("language").notNull(),
    value: text("value").notNull(),
    kind: text("kind", { enum: ["synonym", "abbreviation", "transliteration", "historical", "other"] }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
  },
  (table) => [
    index("topic_aliases_topic_id_idx").on(table.topicId),
    uniqueIndex("topic_aliases_identity_unique").on(table.topicId, table.language, table.value),
  ],
);

export const postgresSchema = { topics, topicNames, topicAliases };

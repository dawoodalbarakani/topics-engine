import { sql } from "drizzle-orm";
import { check, foreignKey, integer, sqliteTable, text, real, uniqueIndex, index } from "drizzle-orm/sqlite-core";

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

export const taxonomies = sqliteTable(
  "taxonomies",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    description: text("description"),
    status: text("status", { enum: ["draft", "active", "archived"] }).notNull().default("draft"),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [
    index("taxonomies_status_idx").on(table.status),
    index("taxonomies_name_idx").on(table.name),
  ],
);

export const taxonomyNodes = sqliteTable(
  "taxonomy_nodes",
  {
    id: text("id").primaryKey(),
    taxonomyId: text("taxonomy_id").notNull().references(() => taxonomies.id, { onDelete: "cascade" }),
    parentId: text("parent_id"),
    name: text("name").notNull(),
    description: text("description"),
    position: integer("position").notNull().default(0),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [
    index("taxonomy_nodes_taxonomy_idx").on(table.taxonomyId),
    index("taxonomy_nodes_parent_idx").on(table.parentId),
    uniqueIndex("taxonomy_nodes_identity_unique").on(table.taxonomyId, table.id),
    foreignKey({
      columns: [table.taxonomyId, table.parentId],
      foreignColumns: [table.taxonomyId, table.id],
      name: "taxonomy_nodes_parent_same_taxonomy_fk",
    }),
    check("taxonomy_nodes_not_self_parent", sql`${table.parentId} IS NULL OR ${table.parentId} <> ${table.id}`),
    check("taxonomy_nodes_position_nonnegative", sql`${table.position} >= 0`),
  ],
);

export const taxonomyNodeTopics = sqliteTable(
  "taxonomy_node_topics",
  {
    id: text("id").primaryKey(),
    nodeId: text("node_id").notNull().references(() => taxonomyNodes.id, { onDelete: "cascade" }),
    topicId: text("topic_id").notNull().references(() => topics.id, { onDelete: "restrict" }),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [
    uniqueIndex("taxonomy_node_topic_unique").on(table.nodeId, table.topicId),
    index("taxonomy_node_topics_topic_idx").on(table.topicId),
  ],
);

export const ontologies = sqliteTable(
  "ontologies",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    description: text("description"),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [index("ontologies_name_idx").on(table.name)],
);

export const ontologyConcepts = sqliteTable(
  "ontology_concepts",
  {
    id: text("id").primaryKey(),
    ontologyId: text("ontology_id").notNull().references(() => ontologies.id, { onDelete: "cascade" }),
    topicId: text("topic_id").references(() => topics.id, { onDelete: "restrict" }),
    preferredLabel: text("preferred_label").notNull(),
    definition: text("definition"),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [
    uniqueIndex("ontology_concepts_identity_unique").on(table.ontologyId, table.id),
    uniqueIndex("ontology_concepts_topic_unique").on(table.ontologyId, table.topicId),
    index("ontology_concepts_label_idx").on(table.ontologyId, table.preferredLabel),
    index("ontology_concepts_topic_idx").on(table.topicId),
  ],
);

export const ontologyRelationTypes = sqliteTable(
  "ontology_relation_types",
  {
    id: text("id").primaryKey(),
    ontologyId: text("ontology_id").notNull().references(() => ontologies.id, { onDelete: "cascade" }),
    code: text("code").notNull(),
    label: text("label").notNull(),
    description: text("description"),
    symmetric: integer("symmetric", { mode: "boolean" }).notNull().default(false),
    transitive: integer("transitive", { mode: "boolean" }).notNull().default(false),
    allowSelfRelation: integer("allow_self_relation", { mode: "boolean" }).notNull().default(false),
    inverseRelationTypeId: text("inverse_relation_type_id"),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [
    uniqueIndex("ontology_relation_types_identity_unique").on(table.ontologyId, table.id),
    uniqueIndex("ontology_relation_types_code_unique").on(table.ontologyId, table.code),
    foreignKey({
      columns: [table.ontologyId, table.inverseRelationTypeId],
      foreignColumns: [table.ontologyId, table.id],
      name: "ontology_relation_types_inverse_same_ontology_fk",
    }),
    check("ontology_relation_types_symmetric_no_inverse", sql`${table.symmetric} = 0 OR ${table.inverseRelationTypeId} IS NULL`),
    check("ontology_relation_types_not_self_inverse", sql`${table.inverseRelationTypeId} IS NULL OR ${table.inverseRelationTypeId} <> ${table.id}`),
  ],
);

export const ontologyRelations = sqliteTable(
  "ontology_relations",
  {
    id: text("id").primaryKey(),
    ontologyId: text("ontology_id").notNull(),
    relationTypeId: text("relation_type_id").notNull(),
    subjectConceptId: text("subject_concept_id").notNull(),
    objectConceptId: text("object_concept_id").notNull(),
    confidence: real("confidence"),
    provenance: text("provenance"),
    reviewStatus: text("review_status", { enum: ["proposed", "approved", "rejected", "deprecated"] }).notNull().default("approved"),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.ontologyId, table.relationTypeId],
      foreignColumns: [ontologyRelationTypes.ontologyId, ontologyRelationTypes.id],
      name: "ontology_relations_type_same_ontology_fk",
    }),
    foreignKey({
      columns: [table.ontologyId, table.subjectConceptId],
      foreignColumns: [ontologyConcepts.ontologyId, ontologyConcepts.id],
      name: "ontology_relations_subject_same_ontology_fk",
    }),
    foreignKey({
      columns: [table.ontologyId, table.objectConceptId],
      foreignColumns: [ontologyConcepts.ontologyId, ontologyConcepts.id],
      name: "ontology_relations_object_same_ontology_fk",
    }),
    check("ontology_relations_confidence_range", sql`${table.confidence} IS NULL OR (${table.confidence} >= 0 AND ${table.confidence} <= 1)`),
    uniqueIndex("ontology_relations_triple_unique").on(
      table.ontologyId, table.relationTypeId, table.subjectConceptId, table.objectConceptId,
    ),
    index("ontology_relations_subject_idx").on(table.ontologyId, table.subjectConceptId),
    index("ontology_relations_object_idx").on(table.ontologyId, table.objectConceptId),
    index("ontology_relations_type_idx").on(table.ontologyId, table.relationTypeId),
  ],
);


export const ontologyEvidenceSources = sqliteTable("ontology_evidence_sources", {
  id: text("id").primaryKey(),
  ontologyId: text("ontology_id").notNull().references(() => ontologies.id, { onDelete: "cascade" }),
  kind: text("kind", { enum: ["document", "url", "quran_ayah", "citation", "manual_note", "import"] }).notNull(),
  title: text("title").notNull(),
  uri: text("uri"),
  locator: text("locator"),
  excerpt: text("excerpt"),
  notes: text("notes"),
  createdBy: text("created_by").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
}, (table) => [
  index("ontology_evidence_sources_ontology_idx").on(table.ontologyId, table.createdAt),
  index("ontology_evidence_sources_kind_idx").on(table.ontologyId, table.kind),
]);

export const ontologyRelationEvidence = sqliteTable("ontology_relation_evidence", {
  relationId: text("relation_id").notNull().references(() => ontologyRelations.id, { onDelete: "cascade" }),
  evidenceId: text("evidence_id").notNull().references(() => ontologyEvidenceSources.id, { onDelete: "restrict" }),
  attachedBy: text("attached_by").notNull(),
  attachedAt: integer("attached_at", { mode: "timestamp_ms" }).notNull(),
}, (table) => [
  uniqueIndex("ontology_relation_evidence_identity_unique").on(table.relationId, table.evidenceId),
  index("ontology_relation_evidence_evidence_idx").on(table.evidenceId),
]);

export const ontologyAuditLog = sqliteTable("ontology_audit_log", {
  id: text("id").primaryKey(),
  ontologyId: text("ontology_id").notNull().references(() => ontologies.id, { onDelete: "cascade" }),
  resourceType: text("resource_type").notNull(),
  resourceId: text("resource_id").notNull(),
  action: text("action").notNull(),
  actor: text("actor").notNull(),
  beforeJson: text("before_json"),
  afterJson: text("after_json"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
}, (table) => [
  index("ontology_audit_log_ontology_created_idx").on(table.ontologyId, table.createdAt),
  index("ontology_audit_log_resource_idx").on(table.resourceType, table.resourceId),
]);

export const quranSources = sqliteTable("quran_sources", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  version: text("version").notNull(),
  license: text("license").notNull(),
  sourceUrl: text("source_url").notNull(),
  attributionNotice: text("attribution_notice").notNull(),
  contentSha256: text("content_sha256").notNull(),
  importedAt: text("imported_at").notNull(),
});

export const quranSurahs = sqliteTable("quran_surahs", {
  surahNumber: integer("surah_number").primaryKey(),
  nameArabic: text("name_arabic").notNull(),
  transliteration: text("transliteration").notNull(),
  nameEnglish: text("name_english").notNull(),
  revelationType: text("revelation_type", { enum: ["Meccan", "Medinan"] }).notNull(),
  revelationOrder: integer("revelation_order").notNull(),
  ayahCount: integer("ayah_count").notNull(),
});

export const quranAyahs = sqliteTable(
  "quran_ayahs",
  {
    globalIndex: integer("global_index").primaryKey(),
    surahNumber: integer("surah_number").notNull().references(() => quranSurahs.surahNumber, { onDelete: "restrict" }),
    ayahNumber: integer("ayah_number").notNull(),
    textUthmani: text("text_uthmani").notNull(),
    sourceId: text("source_id").notNull().references(() => quranSources.id, { onDelete: "restrict" }),
  },
  (table) => [
    uniqueIndex("quran_ayahs_identity_unique").on(table.surahNumber, table.ayahNumber),
    index("quran_ayahs_surah_order_idx").on(table.surahNumber, table.ayahNumber),
  ],
);

export const quranWords = sqliteTable(
  "quran_words",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    surahNumber: integer("surah_number").notNull(),
    ayahNumber: integer("ayah_number").notNull(),
    wordIndex: integer("word_index").notNull(),
    textUthmani: text("text_uthmani").notNull(),
    searchText: text("search_text").notNull(),
    patternText: text("pattern_text").notNull().default(""),
    sourceWordId: integer("source_word_id").notNull(),
    sourceLocation: text("source_location").notNull(),
    sourceId: text("source_id").notNull().references(() => quranSources.id, { onDelete: "restrict" }),
  },
  (table) => [
    foreignKey({
      columns: [table.surahNumber, table.ayahNumber],
      foreignColumns: [quranAyahs.surahNumber, quranAyahs.ayahNumber],
      name: "quran_words_ayah_fk",
    }),
    uniqueIndex("quran_words_position_unique").on(table.surahNumber, table.ayahNumber, table.wordIndex),
    index("quran_words_verse_idx").on(table.surahNumber, table.ayahNumber, table.wordIndex),
    index("quran_words_search_idx").on(table.searchText),
    index("quran_words_pattern_idx").on(table.patternText),
    uniqueIndex("quran_words_source_id_unique").on(table.sourceId, table.sourceWordId),
  ],
);

export const topicAyahs = sqliteTable(
  "topic_ayahs",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    topicId: text("topic_id").notNull().references(() => topics.id, { onDelete: "restrict" }),
    surahNumber: integer("surah_number").notNull(),
    ayahNumber: integer("ayah_number").notNull(),
    sourceReference: text("source_reference"),
    createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    foreignKey({
      columns: [table.surahNumber, table.ayahNumber],
      foreignColumns: [quranAyahs.surahNumber, quranAyahs.ayahNumber],
      name: "topic_ayahs_ayah_fk",
    }),
    uniqueIndex("topic_ayahs_identity_unique").on(table.topicId, table.surahNumber, table.ayahNumber),
    index("topic_ayahs_topic_idx").on(table.topicId),
    index("topic_ayahs_ayah_idx").on(table.surahNumber, table.ayahNumber),
  ],
);


export const quranWordNgrams = sqliteTable(
  "quran_word_ngrams",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    gramSize: integer("gram_size").notNull(),
    normalizedSequence: text("normalized_sequence").notNull(),
    surfaceSequence: text("surface_sequence").notNull(),
    occurrenceCount: integer("occurrence_count").notNull(),
  },
  (table) => [
    uniqueIndex("quran_word_ngrams_identity_unique").on(table.gramSize, table.normalizedSequence),
    index("quran_word_ngrams_frequency_idx").on(table.gramSize, table.occurrenceCount),
  ],
);

export const quranWordNgramOccurrences = sqliteTable(
  "quran_word_ngram_occurrences",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    ngramId: integer("ngram_id").notNull().references(() => quranWordNgrams.id, { onDelete: "cascade" }),
    surahNumber: integer("surah_number").notNull(),
    ayahNumber: integer("ayah_number").notNull(),
    startWordIndex: integer("start_word_index").notNull(),
    endWordIndex: integer("end_word_index").notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.surahNumber, table.ayahNumber],
      foreignColumns: [quranAyahs.surahNumber, quranAyahs.ayahNumber],
      name: "quran_word_ngram_occurrences_ayah_fk",
    }),
    uniqueIndex("quran_word_ngram_occurrences_identity_unique").on(
      table.ngramId, table.surahNumber, table.ayahNumber, table.startWordIndex,
    ),
    index("quran_word_ngram_occurrences_verse_idx").on(
      table.surahNumber, table.ayahNumber, table.startWordIndex,
    ),
    index("quran_word_ngram_occurrences_ngram_idx").on(table.ngramId),
  ],
);

export const sqliteSchema = {
  topics, topicNames, topicAliases, taxonomies, taxonomyNodes, taxonomyNodeTopics,
  ontologies, ontologyConcepts, ontologyRelationTypes, ontologyRelations,
  ontologyEvidenceSources, ontologyRelationEvidence, ontologyAuditLog,
  ontologyEvidenceSources, ontologyRelationEvidence, ontologyAuditLog,
  quranSources, quranSurahs, quranAyahs, quranWords, topicAyahs,
  quranWordNgrams, quranWordNgramOccurrences,
};

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS topics (
  id TEXT PRIMARY KEY NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft', 'active', 'archived')),
  description TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  archived_at INTEGER
);
CREATE INDEX IF NOT EXISTS topics_status_idx ON topics(status);
CREATE INDEX IF NOT EXISTS topics_updated_at_idx ON topics(updated_at);

CREATE TABLE IF NOT EXISTS topic_names (
  id TEXT PRIMARY KEY NOT NULL,
  topic_id TEXT NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
  language TEXT NOT NULL,
  value TEXT NOT NULL,
  preferred INTEGER NOT NULL DEFAULT 0 CHECK(preferred IN (0, 1)),
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS topic_names_topic_id_idx ON topic_names(topic_id);
CREATE INDEX IF NOT EXISTS topic_names_language_idx ON topic_names(language);
CREATE UNIQUE INDEX IF NOT EXISTS topic_names_preferred_unique
  ON topic_names(topic_id, language) WHERE preferred = 1;

CREATE TABLE IF NOT EXISTS topic_aliases (
  id TEXT PRIMARY KEY NOT NULL,
  topic_id TEXT NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
  language TEXT NOT NULL,
  value TEXT NOT NULL,
  kind TEXT NOT NULL CHECK(kind IN ('synonym', 'abbreviation', 'transliteration', 'historical', 'other')),
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS topic_aliases_topic_id_idx ON topic_aliases(topic_id);
CREATE UNIQUE INDEX IF NOT EXISTS topic_aliases_identity_unique ON topic_aliases(topic_id, language, value);

CREATE TABLE IF NOT EXISTS taxonomies (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft', 'active', 'archived')),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS taxonomies_status_idx ON taxonomies(status);
CREATE INDEX IF NOT EXISTS taxonomies_name_idx ON taxonomies(name);

CREATE TABLE IF NOT EXISTS taxonomy_nodes (
  id TEXT PRIMARY KEY NOT NULL,
  taxonomy_id TEXT NOT NULL REFERENCES taxonomies(id) ON DELETE CASCADE,
  parent_id TEXT,
  name TEXT NOT NULL,
  description TEXT,
  position INTEGER NOT NULL DEFAULT 0 CHECK(position >= 0),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  UNIQUE(taxonomy_id, id),
  FOREIGN KEY(taxonomy_id, parent_id) REFERENCES taxonomy_nodes(taxonomy_id, id)
);
CREATE INDEX IF NOT EXISTS taxonomy_nodes_taxonomy_idx ON taxonomy_nodes(taxonomy_id);
CREATE INDEX IF NOT EXISTS taxonomy_nodes_parent_idx ON taxonomy_nodes(parent_id);
CREATE CHECK IF NOT EXISTS taxonomy_nodes_not_self_parent CHECK(parent_id IS NULL OR parent_id <> id);

CREATE TABLE IF NOT EXISTS taxonomy_node_topics (
  id TEXT PRIMARY KEY NOT NULL,
  node_id TEXT NOT NULL REFERENCES taxonomy_nodes(id) ON DELETE CASCADE,
  topic_id TEXT NOT NULL REFERENCES topics(id) ON DELETE RESTRICT,
  created_at INTEGER NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS taxonomy_node_topic_unique ON taxonomy_node_topics(node_id, topic_id);
CREATE INDEX IF NOT EXISTS taxonomy_node_topics_topic_idx ON taxonomy_node_topics(topic_id);

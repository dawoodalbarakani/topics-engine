CREATE TABLE IF NOT EXISTS legacy_topic_records (
  topic_id TEXT PRIMARY KEY NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
  source_table TEXT NOT NULL,
  source_row_json TEXT NOT NULL,
  source_ayah_references TEXT,
  source_related_topics TEXT,
  imported_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS legacy_topic_records_imported_at_idx ON legacy_topic_records(imported_at);

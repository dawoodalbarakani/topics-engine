CREATE TABLE IF NOT EXISTS ontologies (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS ontologies_name_idx ON ontologies(name);

CREATE TABLE IF NOT EXISTS ontology_concepts (
  id TEXT PRIMARY KEY NOT NULL,
  ontology_id TEXT NOT NULL REFERENCES ontologies(id) ON DELETE CASCADE,
  topic_id TEXT REFERENCES topics(id) ON DELETE RESTRICT,
  preferred_label TEXT NOT NULL,
  definition TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  UNIQUE(ontology_id, id),
  UNIQUE(ontology_id, topic_id)
);

CREATE INDEX IF NOT EXISTS ontology_concepts_label_idx ON ontology_concepts(ontology_id, preferred_label);
CREATE INDEX IF NOT EXISTS ontology_concepts_topic_idx ON ontology_concepts(topic_id);

CREATE TABLE IF NOT EXISTS ontology_relation_types (
  id TEXT PRIMARY KEY NOT NULL,
  ontology_id TEXT NOT NULL REFERENCES ontologies(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  label TEXT NOT NULL,
  description TEXT,
  symmetric INTEGER NOT NULL DEFAULT 0 CHECK(symmetric IN (0, 1)),
  transitive INTEGER NOT NULL DEFAULT 0 CHECK(transitive IN (0, 1)),
  allow_self_relation INTEGER NOT NULL DEFAULT 0 CHECK(allow_self_relation IN (0, 1)),
  inverse_relation_type_id TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  UNIQUE(ontology_id, id),
  UNIQUE(ontology_id, code),
  FOREIGN KEY(ontology_id, inverse_relation_type_id)
    REFERENCES ontology_relation_types(ontology_id, id) ON DELETE RESTRICT,
  CHECK(symmetric = 0 OR inverse_relation_type_id IS NULL),
  CHECK(inverse_relation_type_id IS NULL OR inverse_relation_type_id <> id)
);

CREATE TABLE IF NOT EXISTS ontology_relations (
  id TEXT PRIMARY KEY NOT NULL,
  ontology_id TEXT NOT NULL,
  relation_type_id TEXT NOT NULL,
  subject_concept_id TEXT NOT NULL,
  object_concept_id TEXT NOT NULL,
  confidence REAL CHECK(confidence IS NULL OR (confidence >= 0 AND confidence <= 1)),
  provenance TEXT,
  created_at INTEGER NOT NULL,
  FOREIGN KEY(ontology_id, relation_type_id)
    REFERENCES ontology_relation_types(ontology_id, id) ON DELETE RESTRICT,
  FOREIGN KEY(ontology_id, subject_concept_id)
    REFERENCES ontology_concepts(ontology_id, id) ON DELETE RESTRICT,
  FOREIGN KEY(ontology_id, object_concept_id)
    REFERENCES ontology_concepts(ontology_id, id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS ontology_relations_subject_idx ON ontology_relations(ontology_id, subject_concept_id);
CREATE INDEX IF NOT EXISTS ontology_relations_object_idx ON ontology_relations(ontology_id, object_concept_id);
CREATE INDEX IF NOT EXISTS ontology_relations_type_idx ON ontology_relations(ontology_id, relation_type_id);
CREATE UNIQUE INDEX IF NOT EXISTS ontology_relations_triple_unique
  ON ontology_relations(ontology_id, relation_type_id, subject_concept_id, object_concept_id);

CREATE TRIGGER IF NOT EXISTS ontology_relations_self_insert_guard
BEFORE INSERT ON ontology_relations
WHEN NEW.subject_concept_id = NEW.object_concept_id
 AND (SELECT allow_self_relation FROM ontology_relation_types
      WHERE id = NEW.relation_type_id AND ontology_id = NEW.ontology_id) = 0
BEGIN
  SELECT RAISE(ABORT, 'Self-relations are not allowed for this relation type');
END;

CREATE TRIGGER IF NOT EXISTS ontology_relations_self_update_guard
BEFORE UPDATE OF subject_concept_id, object_concept_id, relation_type_id ON ontology_relations
WHEN NEW.subject_concept_id = NEW.object_concept_id
 AND (SELECT allow_self_relation FROM ontology_relation_types
      WHERE id = NEW.relation_type_id AND ontology_id = NEW.ontology_id) = 0
BEGIN
  SELECT RAISE(ABORT, 'Self-relations are not allowed for this relation type');
END;

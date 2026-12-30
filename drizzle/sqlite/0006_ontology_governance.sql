ALTER TABLE ontology_relations
ADD COLUMN review_status TEXT NOT NULL DEFAULT 'approved'
CHECK(review_status IN ('proposed', 'approved', 'rejected', 'deprecated'));

CREATE TABLE ontology_evidence_sources (
  id TEXT PRIMARY KEY NOT NULL,
  ontology_id TEXT NOT NULL REFERENCES ontologies(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK(kind IN ('document', 'url', 'quran_ayah', 'citation', 'manual_note', 'import')),
  title TEXT NOT NULL,
  uri TEXT,
  locator TEXT,
  excerpt TEXT,
  notes TEXT,
  created_by TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX ontology_evidence_sources_ontology_idx ON ontology_evidence_sources(ontology_id, created_at);
CREATE INDEX ontology_evidence_sources_kind_idx ON ontology_evidence_sources(ontology_id, kind);

CREATE TABLE ontology_relation_evidence (
  relation_id TEXT NOT NULL REFERENCES ontology_relations(id) ON DELETE CASCADE,
  evidence_id TEXT NOT NULL REFERENCES ontology_evidence_sources(id) ON DELETE RESTRICT,
  attached_by TEXT NOT NULL,
  attached_at INTEGER NOT NULL,
  UNIQUE(relation_id, evidence_id)
);
CREATE INDEX ontology_relation_evidence_evidence_idx ON ontology_relation_evidence(evidence_id);

CREATE TABLE ontology_audit_log (
  id TEXT PRIMARY KEY NOT NULL,
  ontology_id TEXT NOT NULL REFERENCES ontologies(id) ON DELETE CASCADE,
  resource_type TEXT NOT NULL,
  resource_id TEXT NOT NULL,
  action TEXT NOT NULL,
  actor TEXT NOT NULL,
  before_json TEXT,
  after_json TEXT,
  created_at INTEGER NOT NULL
);
CREATE INDEX ontology_audit_log_ontology_created_idx ON ontology_audit_log(ontology_id, created_at);
CREATE INDEX ontology_audit_log_resource_idx ON ontology_audit_log(resource_type, resource_id);

CREATE TRIGGER ontology_audit_log_no_update
BEFORE UPDATE ON ontology_audit_log
BEGIN SELECT RAISE(ABORT, 'Audit log is immutable'); END;
CREATE TRIGGER ontology_audit_log_no_delete
BEFORE DELETE ON ontology_audit_log
BEGIN SELECT RAISE(ABORT, 'Audit log is immutable'); END;

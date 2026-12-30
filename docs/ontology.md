# Ontology Engine

The ontology layer models formal concepts and typed semantic assertions independently from topic identity and taxonomy placement.

## Core model

- **Ontology**: an independently identified semantic model.
- **Concept**: a stable concept identity with a preferred label and optional definition. A concept may reference one Topic Registry record; the topic remains the authoritative topic identity.
- **Relation type**: a named predicate scoped to one ontology. It declares whether the relation is symmetric or transitive, whether self-relations are allowed, and an optional inverse relation type.
- **Relation assertion**: a directed subject–predicate–object statement with optional confidence and provenance, plus a review lifecycle (`proposed`, `approved`, `rejected`, `deprecated`). New assertions are proposed; only approved assertions participate in inferred graph closure.
- **Evidence source**: a typed document, URL, Quran ayah reference, citation, manual note, or import record. Multiple sources can support one relation.
- **Audit event**: an append-only record of evidence creation, evidence attachment, and relation review decisions.

## Invariants

- All concepts, relation types, and relation assertions are scoped to one ontology.
- A topic can be linked to at most one concept within the same ontology.
- Relation codes are normalized lowercase identifiers.
- Symmetric predicates cannot also declare a separate inverse predicate.
- Self-relations are rejected by default.
- Confidence, when supplied, is in the inclusive range 0–1.
- Relation assertions are unique by ontology, predicate, subject, and object.
- SQLite is the only supported database engine.

The first ontology increment establishes the domain model and SQLite schema. Application services, repository behavior, inverse assertion semantics, transitive closure/querying, and HTTP routes are subsequent increments; they must preserve the invariants above.

## HTTP API

| Method | Endpoint | Purpose | Authorization |
|---|---|---|---|
| GET / POST | `/api/ontologies` | List or create ontologies | Read public; write token |
| GET | `/api/ontologies/:id` | Get ontology | Public read |
| GET / POST | `/api/ontologies/:id/concepts` | List or create concepts | Read public; write token |
| GET / POST | `/api/ontologies/:id/relation-types` | List or define typed predicates | Read public; write token |
| GET / POST | `/api/ontologies/:id/relations` | Query by `conceptId` or create a proposed relation assertion | Read public; write token |\n| GET / POST | `/api/ontologies/:id/evidence` | List or register evidence sources | Read public; write token |\n| GET / POST | `/api/ontologies/:id/relations/:relationId/evidence` | List or attach relation evidence | Read public; write token |\n| PATCH | `/api/ontologies/:id/relations/:relationId/review` | Approve, reject, or deprecate a relation | Write token |\n| GET | `/api/ontologies/:id/audit` | Read immutable governance history | Read public |

All write operations require the server-side `TOPICS_API_TOKEN` bearer token. The token is not exposed to browser code.

## SQLite migration

The ontology tables are introduced by `drizzle/sqlite/0001_ontology.sql`; the standard migration runner applies it once and records it in `schema_migrations`.

The database uses composite foreign keys to prevent a relation from connecting concepts or predicates belonging to different ontologies. SQLite triggers enforce the relation type's self-relation policy.

## Evidence and governance

Migration `0006_ontology_governance.sql` adds typed evidence sources, relation-evidence associations, review status, and the append-only audit log. Existing relation rows migrate as `approved` to preserve existing graph behavior; new relation assertions default to `proposed`. Symmetric, inverse, and transitive inferred edges are generated only from approved assertions. Inferred edges are never persisted.

Evidence source kinds are `document`, `url`, `quran_ayah`, `citation`, `manual_note`, and `import`. URL evidence accepts HTTP(S) only. Audit events are written in the same SQLite transaction as the governed write and database triggers reject audit row updates and deletes. The current API actor label is `api-token`; it intentionally does not claim to identify an individual user.

The ontology workspace exposes a Governance Center for evidence registration, attaching evidence to relation assertions, relation review, and audit history. Mutations continue to require the server-side bearer token.

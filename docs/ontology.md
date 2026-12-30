# Ontology Engine

The ontology layer models formal concepts and typed semantic assertions independently from topic identity and taxonomy placement.

## Core model

- **Ontology**: an independently identified semantic model.
- **Concept**: a stable concept identity with a preferred label and optional definition. A concept may reference one Topic Registry record; the topic remains the authoritative topic identity.
- **Relation type**: a named predicate scoped to one ontology. It declares whether the relation is symmetric or transitive, whether self-relations are allowed, and an optional inverse relation type.
- **Relation assertion**: a directed subject–predicate–object statement with optional confidence and provenance.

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

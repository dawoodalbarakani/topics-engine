# Initial Architecture

## Scope
Topics Engine is a general-purpose topic and knowledge-structure engine. It is not a Qur'an-specific application and must not depend on Midad.

## Domain boundaries

- **Topic:** stable identity and lifecycle of a knowledge subject.
- **Topic name:** language-tagged preferred label.
- **Alias:** alternate label, synonym, transliteration, or historical name.
- **Taxonomy:** an independently managed classification scheme.
- **Taxonomy node:** placement of a topic in a taxonomy; a topic may appear in multiple schemes.
- **Ontology:** a formal conceptual model with classes and typed relations.
- **Relation:** a typed, directed or symmetric connection between topics.
- **Reference:** a source supporting a topic or relation.
- **Metadata:** extensible descriptive properties with defined provenance.

Do not conflate a topic's identity with its placement in a taxonomy or ontology.

## Taxonomy model

Taxonomy schemes are independent from topic identity. A scheme contains a hierarchy of nodes, and topics are attached through a separate many-to-many placement table. A topic may be classified in multiple schemes without duplication. Parent nodes are constrained to the same taxonomy, and application operations reject cyclic moves.

## Legacy import

The existing SQLite `topics.db` is an import source. Preserve all original `topic_id` values. Map the three existing parent fields into explicitly identified relationship/classification structures only after documenting their semantics. Preserve raw source columns or an immutable import snapshot until reconciliation is complete.

## Application architecture

A single Next.js application contains:
- Domain types and invariants.
- Application use cases.
- Drizzle persistence and migrations.
- Next.js Route Handlers and Server Actions.
- Admin UI and exploration views.

No separate backend process is planned.

## Initial implementation sequence

1. Confirm domain terminology and invariants.
2. Model topics and multilingual labels.
3. Model taxonomy schemes and placements.
4. Model ontology concepts and typed relations.
5. Add references, provenance, and validation.
6. Import and reconcile the legacy SQLite data.
7. Add search and graph exploration.
8. Harden authorization, audit, tests, and deployment.

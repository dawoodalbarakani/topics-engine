# Core Domain Model

## Topic aggregate

A Topic is the stable identity of a subject. Its identity is independent from taxonomy placement, ontology modeling, and graph relationships.

### Identity and lifecycle

- `id`: caller-supplied stable identifier. Imports must preserve legacy identifiers.
- `status`: `draft`, `active`, or `archived`.
- `createdAt` / `updatedAt`: lifecycle timestamps.
- `archivedAt`: set only when an active topic is archived.

Lifecycle transitions in this increment:

```text
draft -> active -> archived
```

Archived topics are immutable through the domain operations. No hard-delete operation is provided.

## Multilingual labels

- Every new topic starts with one preferred name in its declared language.
- Additional names are language-tagged.
- A preferred name is unique per language within a topic.
- Duplicate labels in the same language are rejected after trimming and case-insensitive comparison.

## Aliases

Aliases are distinct from preferred and alternate names. Each alias has a language and a controlled kind: synonym, abbreviation, transliteration, historical, or other.


## Ontology and semantic relations

An Ontology is an independent concept space. Concepts may optionally reference a core Topic, but the ontology engine remains usable without the Quran corpus or any domain-specific dataset.

### Concept and relation model

- Concepts have stable IDs, a preferred label, an optional definition, and an optional link to a Topic.
- Relation types belong to one ontology and have a stable code and label.
- Relation types can be marked symmetric or transitive, or can point to an inverse relation type in the same ontology.
- Relations connect a subject concept to an object concept through exactly one relation type. Confidence is optional and constrained to the interval [0, 1]. Provenance is stored as a source or rationale string.
- Self-relations are rejected unless explicitly enabled on the relation type. Cross-ontology endpoints and relation types are rejected.

### Graph derivation

The ontology graph exposes asserted relations as persisted edges and derives additional edges at read time:

- **Symmetric:** emits the reverse edge using the same relation type.
- **Inverse:** emits the reverse edge using the configured inverse relation type.
- **Transitive:** computes reachable concept pairs over asserted edges of a transitive relation type.

Derived edges are not inserted into SQLite. Each derived edge carries its inference rule and the IDs of the asserted relations used as evidence. Asserted and derived edges remain distinguishable in API responses and the UI. The current transitive implementation uses a breadth-first traversal and returns one shortest evidence path per inferred pair.

These rules are formal graph conveniences, not a general theorem prover. They do not establish semantic truth; relation definitions and asserted edges remain the responsibility of the ontology curator.

## Deliberate boundaries

This is a general-purpose domain model. It contains no Qur'an, scripture, Midad, or domain-specific assumptions. Taxonomies, ontologies, relations, provenance, and persistence are modeled as independent reusable capabilities.

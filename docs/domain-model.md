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

## Deliberate boundaries

This is a general-purpose domain model. It contains no Qur'an, scripture, Midad, or domain-specific assumptions. Taxonomies, ontologies, relations, provenance, and persistence are separate upcoming increments.

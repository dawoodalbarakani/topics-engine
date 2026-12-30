# Persistence Layer

## Storage targets

- SQLite is the default local-development provider.
- PostgreSQL is the production provider.
- Both dialects implement the same initial logical model: topics, multilingual topic names, and typed aliases.

## Tables

| Table | Purpose |
|---|---|
| `topics` | Stable topic identity, lifecycle status, description, timestamps |
| `topic_names` | Language-tagged labels and preferred-name designation |
| `topic_aliases` | Language-tagged aliases with a controlled alias kind |

Topic identifiers are caller-supplied strings. This is intentional: importers can preserve source identifiers instead of silently replacing them with generated IDs.

Child rows reference `topics.id` and cascade only when a topic is explicitly deleted at the database layer. The application repository intentionally exposes no delete operation.

## Repository

The initial repository adapter supports SQLite and performs aggregate creation in a single transaction. Reads reconstruct the Topic aggregate from its three tables. A child insert failure rolls back the parent insert.

PostgreSQL schema and Drizzle configuration are included. The PostgreSQL repository adapter and production connection lifecycle will be completed before enabling PostgreSQL writes in the application.

## Commands

```bash
pnpm db:generate:sqlite
pnpm db:migrate:sqlite

# Production schema generation/migration
pnpm db:generate:postgres
pnpm db:migrate:postgres
```

Use `DATABASE_PROVIDER=postgres` and `DATABASE_URL` only in production. Never commit database files or credentials.

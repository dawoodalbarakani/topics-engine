# Persistence Layer

## Storage engine

SQLite is the only supported database engine for development, tests, and production. Drizzle ORM with `better-sqlite3` provides the persistence adapter. No alternative database provider or runtime switching is supported.

## Tables

| Table | Purpose |
|---|---|
| `topics` | Stable topic identity, lifecycle status, description, timestamps |
| `topic_names` | Language-tagged labels and preferred-name designation |
| `topic_aliases` | Language-tagged aliases with a controlled alias kind |

Topic identifiers are caller-supplied strings. Importers can preserve source identifiers instead of silently replacing them with generated IDs.

Child rows reference `topics.id` and cascade only when a topic is explicitly deleted at the database layer. The application repository intentionally exposes no delete operation.

## Repository

The SQLite repository performs aggregate creation in a single transaction. Reads reconstruct the Topic aggregate from its three tables. Updates persist lifecycle and description changes. Listing supports status filtering and offset pagination. A child insert failure rolls back the parent insert.

SQLite connections enable WAL mode and foreign-key enforcement.

## Configuration

Set `SQLITE_DATABASE_PATH` to override the default `./data/topics.db` path. No database provider selector is required because SQLite is the sole supported engine.

## Commands

```bash
pnpm db:generate
pnpm db:migrate
```

Never commit database files or credentials. Back up the SQLite database before applying production migrations.

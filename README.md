# Topics Engine

A standalone, general-purpose Topics Engine for managing topic identity, multilingual labels, aliases, taxonomies, ontologies, typed relations, metadata, search, validation, and data exchange.

## Stack

- Next.js App Router + TypeScript (single full-stack application)
- Drizzle ORM with **SQLite only**
- Zod validation
- Vitest and Playwright
- Arabic RTL, responsive UI, dark-first design

SQLite is the sole supported database in development, testing, and production. PostgreSQL and other database engines are intentionally out of scope.

## Quran text and word data

The engine imports the supplied Uthmani verse and word JSON datasets into SQLite, preserving full ayah text and ordered word tokens. Topic-to-ayah links are normalized so topic pages display the complete verse rather than only a numeric reference. See [Quran Data Model](docs/quran-data-model.md).

Import the supplied files with `pnpm quran:import -- data/import/uthmani.json "data/import/uthmani(1).json"` after `pnpm db:migrate`. To migrate the original topics database, run `pnpm topics:import-legacy -- /path/to/topics.db`, then `pnpm topics:link-ayahs -- /path/to/topics.db` to materialize the original topic-to-ayah references.

## Core domain

The core domain provides stable topic identity, multilingual names, typed aliases, and a guarded lifecycle. See [Domain Model](docs/domain-model.md), [Architecture](docs/architecture.md), and [Application API](docs/application-api.md).

## Development

```bash
pnpm install
pnpm dev
```

## Database

```bash
pnpm db:generate
pnpm db:migrate
```

The default database path is `./data/topics.db`. Override it with `SQLITE_DATABASE_PATH`.

## Verification

```bash
pnpm typecheck
pnpm lint
pnpm test
pnpm build
```

# Topics Engine

A standalone, general-purpose Topics Engine for managing topic identity, multilingual labels, aliases, taxonomies, ontologies, typed relations, metadata, search, and data exchange.

## Stack

- Next.js App Router + TypeScript (single full-stack application)
- Drizzle ORM
- SQLite for local development; PostgreSQL for production
- Zod validation
- Vitest and Playwright
- Arabic RTL, responsive UI, dark-first design

## Core domain

The first domain increment introduces the Topic aggregate, multilingual names, typed aliases, and a guarded lifecycle. See [Domain Model](docs/domain-model.md) and [Architecture](docs/architecture.md).

## Development

```bash
pnpm install
pnpm dev
```

## Verification

```bash
pnpm typecheck
pnpm lint
pnpm test
pnpm build
```

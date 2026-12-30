# Topics Engine

A standalone, reusable Topics Engine for managing knowledge topics, taxonomies, ontologies, semantic relations, multilingual names, references, and search.

## Product direction

- **Application:** one full-stack Next.js application.
- **Language:** TypeScript only.
- **Runtime:** Next.js App Router (server and client components, Route Handlers, Server Actions).
- **UI:** React, Tailwind CSS, shadcn/ui.
- **Persistence:** Drizzle ORM; SQLite for local development and PostgreSQL for production.
- **Validation:** Zod.
- **Testing:** Vitest and Playwright.

No separate Go, NestJS, ASP.NET, or standalone backend service is part of this project.

## Core capabilities

1. Topic registry and lifecycle.
2. Multilingual topic names, aliases, and descriptions.
3. Independent taxonomies and hierarchical classification.
4. Ontology concepts and typed semantic relations.
5. Topic-to-topic and topic-to-reference links.
6. Search, filtering, and graph exploration.
7. Import, export, validation, and audit history.

## Development

Use Node.js 20.9 or later and pnpm.

```bash
pnpm install
pnpm dev
```

Open http://localhost:3000.

## Existing data

The supplied `topics.db` is a legacy import source. Its original topic identifiers and source values must be preserved during migration. Do not overwrite or destructively transform the source database.

## Engineering principles

- Keep the domain model independent from UI components.
- Prefer the smallest implementation that satisfies a verified requirement.
- Preserve source data and use explicit, reversible migrations.
- Validate all untrusted input at application boundaries.
- Do not merge topics solely because their labels look similar.
- Record provenance for imported and curated knowledge.

## License

MIT.

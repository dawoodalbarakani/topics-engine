# Repository instructions

## Product constraints

- Build Topics Engine as one integrated Next.js App Router application.
- TypeScript is the only application programming language.
- Do not introduce Go, NestJS, ASP.NET, a separate API server, or a second frontend.
- Keep server-side domain logic inside the Next.js application.
- **Use SQLite exclusively** for development, tests, and production through Drizzle ORM.
- Never add PostgreSQL, MySQL, or another database engine, adapter, schema, dependency, migration configuration, or runtime provider.
- Use shadcn/ui and Tailwind CSS for the interface; support Arabic RTL and responsive layouts.

## Ponytail

- Read the existing implementation before changing it.
- Prefer native Next.js, TypeScript, and platform features over new dependencies.
- Avoid speculative abstractions and premature modules.
- Do not weaken validation, authorization, accessibility, or data safety to reduce code.
- Mark deliberate shortcuts with a `ponytail:` comment and state the upgrade trigger.

## Data safety

- Preserve legacy topic IDs when importing `topics.db`.
- Never silently merge or delete topics.
- Back up before data migrations.
- Make migrations transactional where supported and verify row counts, foreign keys, and integrity.
- Keep original source values available for reconciliation.

## Verification

Before considering a change complete, run the relevant type check, lint, tests, and production build. Add focused regression tests for non-trivial behavior.

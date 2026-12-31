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

SQLite is initialized automatically by the Node.js server before it begins serving requests:

1. The database file is created when it does not exist.
2. Its parent directory is created recursively.
3. The migration runner creates `schema_migrations` and applies pending SQL migrations in filename order.
4. Applied migrations are recorded and never re-applied on subsequent starts.
5. A SQLite immediate write transaction serializes concurrent startup migrations across workers. Each migration batch is atomic; startup fails rather than serving against a partially migrated schema.

The default database path is `./data/topics.db`. Override it with `SQLITE_DATABASE_PATH`. Ensure the directory is writable and persistent in production. The application also runs the same idempotent migration check when opening its database connection, so CLI and server startup share one migration mechanism.

Online backups are written to `./data/backups` by default; override this with `SQLITE_BACKUP_DIRECTORY`. Each backup is checked for SQLite integrity and migration compatibility before being retained. The database operations screen lists saved backups with timestamps, sizes, and SHA-256 checksums, and supports downloading prior snapshots. Mount this directory on persistent storage separately or alongside the database volume. Backups are not automatically pruned; configure external retention/rotation appropriate to your storage policy.

Manual database commands remain available:

```bash
pnpm db:generate
pnpm db:migrate
pnpm db:restore -- /absolute/path/to/backup.sqlite
```

**Restore is an offline maintenance operation.** Stop every Next.js/Coolify application worker before running it. The command validates SQLite integrity and exact migration compatibility, creates and verifies a pre-restore backup in the configured backup directory, stages the candidate beside the live database, and swaps it into place. If the swap fails, it attempts to put the previous database back. Do not invoke restore through a public HTTP endpoint.

For production, mount a persistent volume at the database directory; do not store the SQLite file in an ephemeral container filesystem.

## Verification

```bash
pnpm typecheck
pnpm lint
pnpm test
pnpm build
```


### Scheduled SQLite backups and retention

Create and verify a persistent online backup:

```bash
pnpm db:backup
```

Prune only checksum-verified backups according to the configured policy:

```bash
pnpm db:backup:prune
```

Defaults are 30 days and 30 backups (`SQLITE_BACKUP_RETENTION_DAYS`, `SQLITE_BACKUP_RETENTION_MAX`). The newest checksum-valid backup is always retained, even when it is older than the age limit. Files with missing or mismatched checksums are ignored rather than automatically deleted. The in-app backup history also excludes checksum-mismatched files.

For a single-instance Coolify deployment, configure a host/container scheduler (cron or Coolify Scheduled Tasks) to run the backup daily and pruning after it. Example crontab, adjusted to the actual persistent application path:

```cron
15 2 * * * cd /app && pnpm db:backup >> /app/data/backup-cron.log 2>&1
45 2 * * * cd /app && pnpm db:backup:prune >> /app/data/backup-cron.log 2>&1
```

Do not start an in-process scheduler in every Next.js worker: multiple replicas could run duplicate jobs. Ensure the scheduler runs exactly once, and mount both `SQLITE_DATABASE_PATH` and `SQLITE_BACKUP_DIRECTORY` on persistent storage. Test scheduled backups and restores before relying on them for disaster recovery.


### Backup monitoring and restore drills

The database operations screen exposes a read-only backup status endpoint at `/api/database/backup-status`: valid backup count, aggregate size, latest backup age, invalid/orphaned snapshot count, retention settings, and recent operation outcomes. The append-only `operations.jsonl` file is stored beside backup snapshots; protect and persist this directory.

Run a restore drill without touching the live database:

```bash
pnpm db:backup:test-restore
```

The command selects the newest checksum-valid snapshot, copies it into an isolated temporary directory, opens it read-only, and checks SQLite integrity plus exact migration compatibility. It removes the temporary database afterward. Schedule this after the daily backup (for example, weekly); it never replaces the live database. Keep operation logs and backup files on persistent storage.


### Backup alerts and scheduled recovery checks

Run the complete operational cycle from one external scheduler:

```bash
pnpm db:backup:cycle
```

The cycle creates a verified backup, prunes checksum-verified expired snapshots, then performs an isolated restore drill against the newest valid snapshot. It stops at the first failed step, records the outcome in `operations.jsonl`, exits non-zero, and optionally posts a failure-only JSON notification to `SQLITE_BACKUP_ALERT_WEBHOOK`. Configure a trusted HTTPS endpoint and keep its URL out of source control.

The status endpoint reports backup-volume total/free/used bytes and alert indicators. Defaults flag a missing or older-than-26-hour backup, invalid/orphaned snapshots, a failed latest operation, and volume usage at or above 90%. Tune with `SQLITE_BACKUP_ALERT_MAX_AGE_HOURS` and `SQLITE_BACKUP_ALERT_DISK_PERCENT`. Filesystem capacity may be unavailable for some network or virtual mounts; capacity is then reported as unknown.

Example daily cycle at 02:15:

```cron
15 2 * * * cd /app && pnpm db:backup:cycle >> /app/data/backup-cycle.log 2>&1
```

The cycle requires persistent database and backup directories and exactly one scheduler instance. The webhook reports pipeline failures only; it does not transmit database content or backup files.

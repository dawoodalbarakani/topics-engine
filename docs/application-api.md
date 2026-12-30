# Application Layer and API

## Application service

The application service coordinates domain operations and repository persistence:

- Create a draft topic while preserving the caller-supplied ID.
- Retrieve a topic by stable ID.
- List topics with status filtering and offset pagination.
- Update the topic description.
- Activate draft topics.
- Archive active topics.

Domain lifecycle and immutability rules remain enforced by the domain model, not by route handlers.

## HTTP endpoints

| Method | Endpoint | Purpose | Authorization |
|---|---|---|---|
| GET | `/api/topics` | List topics; accepts `status`, `page`, `pageSize` | Public read |
| POST | `/api/topics` | Create a topic | Bearer token |
| GET | `/api/topics/:id` | Retrieve a topic | Public read |
| PATCH | `/api/topics/:id` | Update description | Bearer token |
| POST | `/api/topics/:id/activate` | Activate a draft topic | Bearer token |
| POST | `/api/topics/:id/archive` | Archive an active topic | Bearer token |

Set `TOPICS_API_TOKEN` in the server environment. Mutating requests must include:

```http
Authorization: Bearer <TOPICS_API_TOKEN>
```

Mutations fail closed with HTTP 503 when the token is not configured and HTTP 401 when the supplied token is invalid. The token is compared in constant time. Do not expose it to browser bundles.

## Response and error conventions

- Successful create: HTTP 201 with `{ data }`.
- Successful reads and state changes: HTTP 200.
- Invalid input, malformed JSON, or invalid domain transition: HTTP 400.
- Unknown topic ID: HTTP 404.
- Duplicate identity / database constraint conflict: HTTP 409.
- Missing server token configuration: HTTP 503.
- Unexpected server failure: HTTP 500 with a generic message.

List responses include `items` and `pagination` metadata.

## Persistence

SQLite is the sole supported database engine for all environments. Configure the database file path with `SQLITE_DATABASE_PATH`. The runtime creates the parent directory when needed. No database provider selector or alternative database adapter exists.

## Verification

```bash
pnpm typecheck
pnpm lint
pnpm test
pnpm build
```


## Ontology API

All ontology reads are public. Ontology mutations require the same server-side `TOPICS_API_TOKEN` bearer authorization described above.

| Method | Endpoint | Purpose |
|---|---|---|
| GET / POST | `/api/ontologies` | List and create ontologies |
| GET | `/api/ontologies/:id` | Retrieve an ontology |
| GET / POST | `/api/ontologies/:id/concepts` | List and create concepts |
| GET / POST | `/api/ontologies/:id/relation-types` | List and define typed relations |
| GET / POST | `/api/ontologies/:id/relations` | List relations for a required `conceptId`, or create a relation |
| GET | `/api/ontologies/:id/graph` | Return the ontology graph, including derived edges |

The graph response contains `nodes`, `relationTypes`, and `edges`. Every asserted edge has `inferred: false`. Read-time derived edges have `inferred: true`, an `inference` value of `symmetric`, `inverse`, or `transitive`, and `evidenceRelationIds` pointing to the asserted records used to derive it. Derived edges are not persisted.

The web workspace is available at `/ontologies` and `/ontologies/:id`. It supports ontology creation, concept registration, relation-type definition, asserted relation entry, and graph inspection. The administrative bearer token is entered into the form and held only in component memory for the current page session; it is not stored in the database or browser storage.

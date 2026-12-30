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
- Invalid input or domain transition: HTTP 400.
- Unknown topic ID: HTTP 404.
- Duplicate identity / database constraint conflict: HTTP 409.
- Missing server token configuration: HTTP 503.
- Unexpected server failure: HTTP 500 with a generic message.

List responses include `items` and `pagination` metadata.

## Storage provider status

SQLite is the currently wired runtime repository. PostgreSQL schema and connection setup remain in the repository, but the PostgreSQL repository adapter is not implemented yet. The runtime deliberately refuses to start the API with `DATABASE_PROVIDER=postgres` rather than silently routing production writes to SQLite or exposing an incomplete adapter.

## Verification

```bash
pnpm typecheck
pnpm lint
pnpm test
pnpm build
```

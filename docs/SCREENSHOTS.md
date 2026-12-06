# Implementation and test screenshots

These images document important code paths and verification results. Code images are rendered from the exact source excerpts named in each image; test images contain actual command or live HTTP output. No `.env` contents, credentials, or account data are shown.

## Key code paths

### Vercel API routing

The rewrite sends `/api/*` requests to the shared function, which restores the original API path before dispatch.

![Vercel API routing](screenshots/01_api_routing.png)

Source: [vercel.json](../vercel.json), [api/index.js](../api/index.js).

### Turso schema initialization

The schema creation statements are made idempotent so new serverless instances can initialize against the existing database.

![Turso schema initialization](screenshots/02_turso_schema.png)

Source: [db.js](../server/src/db.js).

### Registration and request dispatch

This excerpt shows registration validation and how the API router selects and executes a matching route.

![Registration and request dispatch](screenshots/03_registration_route.png)

Source: [server.js](../server/src/server.js).

### Turso regression and integration tests

The test excerpt covers repeatable schema initialization and API read/write behavior through the Turso-compatible adapter.

![Turso tests](screenshots/04_turso_tests.png)

Source: [turso.test.js](../server/tests/turso.test.js).

## Verification output

### Backend test suite

Captured from `npm test`; all six tests passed.

![npm test results](screenshots/05_npm_test_results.png)

### Production API smoke tests

Live checks against the deployed site. The registration probe uses `{}` intentionally, so it only tests validation and does not create an account.

![Production API smoke tests](screenshots/06_production_api_smoke_tests.png)

For all documented endpoints, see [Swagger endpoint tests](SWAGGER_ENDPOINTS.md), which includes a separate screenshot for each operation.

---
applyTo: "app/src/testing/mocks/**,app/mock-server.ts"
---

# Mock API server (MSW, @mswjs/data)

Practice: `local-standins` (skill `reference`).

- The API the app calls is stood in by MSW handlers in `src/testing/mocks/handlers/<resource>.ts`, collected in `handlers/index.ts`. The same handlers run in three places: in-process for Vitest (`server.ts`), as a real HTTP server for local runs and e2e (`mock-server.ts`, port `NEXT_PUBLIC_MOCK_API_PORT`), and in the browser worker (`browser.ts`).
- Data lives in the `@mswjs/data` models of `src/testing/mocks/db.ts`. A handler reads and writes through `db.<model>` and calls `persistDb('<model>')` after a write, so the HTTP server keeps its data in `mocked-db.json` between requests.
- A handler behaves like the real API: `networkDelay()`, `requireAuth(cookies)` first, `requireAdmin(user)` where the rule needs it, records scoped to the caller, `sanitizeUser` before a user leaves, and 400, 401, 404 and 500 answers as `{ message }` (`.harness/reference/app/src/testing/mocks/handlers/discussions.ts`).
- Every path starts with `env.API_URL`. A new request in `features/<feature>/api/` gets its handler in the same change; the response has the shape of its type in `src/types/api.ts`.
- Everything here is test support: nothing under `src/app`, `src/features` or the shared folders imports it, it has no tests of its own, and it is never mutated.

---
applyTo: "app/src/**/__tests__/**,app/src/testing/**,app/__mocks__/**,app/vitest.config.ts,scripts/*.test.mjs"
---

# Tests (Vitest, Testing Library, MSW)

Practice: `app-tests` (skill `reference`).

## Which file gets which test
| Kind of file | How it is proved | Example |
|---|---|---|
| screen under `src/app/**/_components/` | rendered whole in `__tests__/` beside the route, its requests answered by the handlers | `.harness/reference/app/src/app/app/discussions/__tests__/discussions.test.tsx` |
| form or other feature component with its own flow | rendered with `renderApp`, asserting what its callback receives | `src/features/auth/components/__tests__/login-form.test.tsx` |
| feature `api/` file, list or dialog component of a feature | through the screen test that uses it; no test of its own | `.harness/reference/app/src/features/discussions/api/create-discussion.ts` |
| shared UI component with behaviour | small test in its `__tests__/` | `ui/src/components/dialog/__tests__/dialog.test.tsx` |
| hook | `renderHook` in `src/hooks/__tests__/` | `src/hooks/__tests__/use-disclosure.test.ts` |
| pure rule or store | plain unit test | `src/lib/__tests__/authorization.test.tsx`, `ui/src/components/notifications/__tests__/notifications.test.ts` |
| `page.tsx`, layouts, `config/`, `types/`, `index.ts` re-exports, stories | none; the e2e journey covers the wiring | `e2e/tests/smoke.spec.ts` |

## How
- Render with `renderApp` from `src/testing/test-utils.tsx`: it wraps the real `AppProvider` and signs in a generated user (pass `user: null` for signed-out). Import `screen`, `userEvent`, `waitFor` and `within` from the same file.
- Never replace one of the app's own modules (no `vi.mock('@/…')`, no stubbed hook or api function): the request leaves the real hook and the MSW handlers in `src/testing/mocks/handlers/` answer it from the in-memory database.
- Seed through the database, never through component props: `createUser`, `create<Model>` in `test-utils.tsx`, or `db.<model>.create` with data from `src/testing/data-generators.ts`. No hand-written sample objects where a generator exists.
- Find elements the way a person does: `getByRole` with its name, `findBy…` for what arrives later, `waitForLoadingToFinish()` after the first render.
- `src/testing/setup-tests.ts` starts the server with `onUnhandledRequest: 'error'`, resets handlers and the database after each test and replaces only framework modules (`next/navigation`, `zustand` through `__mocks__/zustand.ts`). A request without a handler fails the test: add the handler.
- `test('should …')` names say the behaviour; Given, When and Then are separated by blank lines. A table test asserts every row the same way.
- `yarn vitest run <file>` runs once; plain `yarn test` watches and is never used by a recipe.

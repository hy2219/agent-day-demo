---
applyTo: "app/e2e/**,app/playwright.config.ts"
---

# End-to-end (Playwright)

Practice: `e2e` (skill `reference`).

- Journeys live in `e2e/tests/<journey>.spec.ts` and run with `just accept`: the mock API server is started first (`just up`), Playwright starts the dev server itself (`webServer` in `playwright.config.ts`).
- `e2e/tests/auth.setup.ts` registers a generated user, signs in and saves the session to `e2e/.auth/user.json`; the `chromium` project depends on it and starts signed in. A journey never signs in again.
- A journey walks one feature-map row as a person does: `getByRole` and `getByLabel` with visible names, `waitForURL` after navigation, `expect(...).toBeVisible()` for what the person must see, closing each notification it causes (`e2e/tests/smoke.spec.ts`).
- The slice CLI looks for the journey in the output of `just accept` (the `list` reporter prints each title): title a new journey with its feature-map ID, `test('<ID>: <journey>', …)`, and name it the same way on its E2E task.
- Data comes from `src/testing/data-generators.ts`, so runs do not collide; a journey cleans up what it creates.
- Never stub the network in a journey: the mock API server answers.

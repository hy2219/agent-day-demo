---
description: "Execute the implementation planning workflow using the plan template."
---

## Harness rules

Use the harness `plan-template`.

- **Study first (skill `study`).** Refresh the domain map (`docs/DOMAIN.md`) for what the slice touches, from this repository only, and the practice map (`docs/ARCHITECTURE.md`) from this repository's Exemplars and the reference. Fill "Codebase analysis" and "Domain model" from the domain map, and "Examples to mirror" from the practice map.
- For every decision, name the example to mirror. Use this repository's Exemplar when one exists. Use the reference (skill `reference`) only for a concern this repository does not cover yet,
  and say how it is adapted to this repository's names.
- Test what the reference tests, where and how it does (`.github/instructions/typescript-tests.instructions.md`): never plan a test only so that a file has one. Rules are proved by unit tests, a screen with its requests by a screen test,
  and one journey per feature-map row by e2e (unit ≥ integration ≥ e2e).

- Fill "Domain model": the bounded context, the aggregates the slice changes, the invariants their verbs enforce, value objects, domain events and new glossary terms. A rule that spans two aggregates is a design question for the requester, not a cross-aggregate transaction.
- Modules follow the dependency direction in `docs/ARCHITECTURE.md`. External systems get a client, handlers that stand in for them and their types (skill `reference`).
- UI uses only the shared components (`paths.ui_catalog`). A missing component is added there with its story first (skill `reference`).
- Per AC: test name, file, kind, the reference test to mirror, and the expected Red. Where each kind lives:
  | Kind | Implementation → how it is proved |
  |---|---|
  | route (`page.tsx`, layout) | `app/src/app/<route>/` → the e2e journey |
  | screen | `app/src/app/<route>/_components/<screen>.tsx` → `app/src/app/<route>/__tests__/<screen>.test.tsx`, rendered with its real hooks and answered by the handlers |
  | feature request file, feature component | `app/src/features/<feature>/{api,components}/` → the screen test that uses it; a form with its own flow gets `components/__tests__/<name>.test.tsx` |
  | permission or other pure rule, hook, store | `app/src/lib/`, `app/src/hooks/` → `__tests__/<name>.test.ts(x)` beside it |
  | shared component | `app/src/components/ui/<name>/` → its story, and `__tests__/<name>.test.tsx` when it has behaviour |
  | mock API handler | `app/src/testing/mocks/handlers/<resource>.ts` → none of its own: the screen tests and journeys run through it |
  | e2e | `app/e2e/tests/<journey>.spec.ts` (Playwright against the dev server and the mock API server) |
- List statecharts, feature-map rows and formal models (skill `formal-verification`) that this slice adds or changes.
- List human gates touched. The consented feature brief (skill `harness-loop` §2) must already name them; a new one goes back to the requester.

{CORE_TEMPLATE}

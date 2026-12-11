---
applyTo: "app/src/**,app/*.mjs,app/*.cjs,app/package.json,app/tsconfig.json,app/.env.example"
---

# Next.js app (App Router, React, TypeScript, yarn)

Practices: `app-build`, `project-structure`, `routing`, `api-layer`, `configuration`, `auth`, `forms`, `error-handling` (skill `reference`).

## Structure
- `src/app/` holds routes only. `src/features/<feature>/` holds a feature's `api/` and `components/`. Shared code lives in `src/components/`, `src/hooks/`, `src/lib/`, `src/types/`, `src/utils/` and `src/config/`.
- Imports go one way: `app` → `features` → shared. A feature never imports another feature; a screen under `src/app/` composes two features (`.harness/reference/app/src/app/app/discussions/_components/discussions.tsx`). The ESLint config enforces both with `import/no-restricted-paths`: a new feature adds its zone there.
- Files and folders are kebab-case (`check-file` rules); imports use the `@/` alias and the `import/order` groups. `yarn lint --fix` applies Prettier through ESLint; there is no separate format step.

## Routes
- A route folder holds a thin `page.tsx`, the screen in `_components/` and the screen's test in `__tests__/` (`.harness/reference/app/src/app/app/discussions/`).
- `page.tsx` is a Server Component: it exports `metadata`, prefetches the screen's queries into a `QueryClient` and renders the screen inside `HydrationBoundary` (`.harness/reference/app/src/app/app/discussions/page.tsx`). Screens and feature components are Client Components (`'use client'`).
- Links are built from `src/config/paths.ts`, never from string literals.

## Requests
- One file per request in `features/<feature>/api/`: the zod input schema and its inferred type, the fetcher on `api` from `src/lib/api-client.ts`, the query options, and the hook (`.harness/reference/app/src/features/discussions/api/get-discussions.ts`, `create-discussion.ts`).
- A mutation hook invalidates or updates the queries it changes in its own `onSuccess`, then calls the caller's (`mutationConfig`).
- Response types come from `src/types/api.ts`. Components never call `fetch` or `api` directly.

## Settings
- Read environment variables only through `env` from `src/config/env.ts`; add the key to its zod schema and to `.env.example`. Adding one is a human gate.

## Sign-in and permissions
- The current user is `useUser()` from `src/lib/auth.tsx`; login, register and logout are its mutations.
- A permission is a function in `src/lib/authorization.ts` with a unit test (`src/lib/__tests__/authorization.test.tsx`). A component that needs one returns `null` or a guard message when it is false (`.harness/reference/app/src/features/discussions/components/create-discussion.tsx`, `src/app/app/users/_components/admin-guard.tsx`); the API enforces the same rule.

## Forms and feedback
- A form is `Form` from `@repo/ui/form` with the schema of its request file; create and update forms open in `FormDrawer` and close on success (`.harness/reference/app/src/features/discussions/components/create-discussion.tsx`).
- Success is reported with `useNotifications().addNotification`; a failed request is reported by the API client itself, so components add no error toast of their own.
- A section that loads its own data sits in an `ErrorBoundary` with a fallback (`.harness/reference/app/src/app/app/discussions/[discussionId]/_components/discussion.tsx`).

# Tasks: [FEATURE]

**Input**: spec.md, plan.md | **Pipeline**: slice-pipeline

<!-- The slice CLI reads these lines: their shapes and meaning are in `node .harness/bin/slice.mjs help`. -->

## Phase 1: [User story title] (vertical slice)

### AC-1: [Given/When/Then summary]
- [ ] T001 Red: `should [what the person sees after doing what]` in `app/src/app/[route]/__tests__/[screen].test.tsx`

### AC-2: [summary]
- [ ] T002 Red: `should [outcome] when [condition]` in `app/src/lib/__tests__/[rule].test.ts`

### AC-3: [summary]
- [ ] T003 Guard: `should [outcome] when [condition]` in `app/src/components/ui/[name]/__tests__/[name].test.tsx`
- [ ] T004 E2E: `[FEATURE-ID]: [journey]` in `app/e2e/tests/[journey].spec.ts`

## Acceptance and drift: pipeline stages 9 and 10, not tasks

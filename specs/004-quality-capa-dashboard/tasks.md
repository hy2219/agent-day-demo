# 테스트 작업: 생산 품질 조회

### AC-1

- [ ] T001 Red: `should compute summary, risk judgment, dynamic defect-rate precision and threshold validation` in `app/src/features/quality/domain/__tests__/quality-rules.test.ts` (ref: `.harness/reference/app/src/lib/__tests__/authorization.test.tsx`)
- [ ] T001 Red: `should render custom empty message, row class names and client-side pagination` in `ui/src/components/table/__tests__/table.test.tsx` (ref: `ui/src/components/button/__tests__/button.test.tsx`)
- [ ] T002 Red: `should render four summary cards and the first twenty batches on initial load` in `app/src/app/dashboard/__tests__/quality-dashboard.test.tsx` (needs: `@tanstack/react-query` and `@testing-library/user-event` pinned in `app/package.json` & `yarn.lock`, `import/no-restricted-paths` in `app/eslint.config.mjs`; ref: `.harness/reference/app/src/app/app/discussions/__tests__/discussions.test.tsx`)

### AC-2

- [ ] T003 Red: `should paginate twenty batches per page, filter risk-only batches from page one, and highlight risk batches with dynamic precision` in `app/src/app/dashboard/__tests__/quality-dashboard.test.tsx` (ref: `.harness/reference/app/src/app/app/discussions/__tests__/discussions.test.tsx`)

### AC-3

- [ ] T004 Red: `should persist a valid warning threshold across reloads and reject invalid threshold input` in `app/src/app/dashboard/__tests__/quality-dashboard.test.tsx` (ref: `.harness/reference/app/src/app/app/discussions/__tests__/discussions.test.tsx`)

### AC-4

- [ ] T005 Red: `should show the empty risk-batch message when no batches exceed the threshold and restore the full list when cleared` in `app/src/app/dashboard/__tests__/quality-dashboard.test.tsx` (ref: `.harness/reference/app/src/app/app/discussions/__tests__/discussions.test.tsx`)

### AC-5

- [ ] T006 Red: `should show the error fallback without zero placeholders and preserve current filter and page on retry` in `app/src/app/dashboard/__tests__/quality-dashboard.test.tsx` (ref: `.harness/reference/app/src/app/app/discussions/__tests__/discussions.test.tsx`)

### AC-6

- [ ] T007 Red: `should proxy validated quality reads without exposing stand-in details and reject disallowed stand-in requests` in `app/src/app/api/batches/__tests__/quality-routes.test.ts` (ref: `app/src/app/__tests__/connection.test.tsx`)
- [ ] T008 E2E: `QUALITY-01: 비공개 대시보드에서 요약·목록·위험 필터·경고 기준을 확인한다` in `app/e2e/tests/quality-dashboard.spec.ts` (ref: `app/e2e/tests/smoke.spec.ts`)

# 테스트 작업: 생산 품질 조회

### AC-1

- [ ] T001 Red: `should compute raw arithmetic mean defect rate and downtime percentage across batches` in `app/src/features/quality/domain/__tests__/quality-rules.test.ts` (ref: `.harness/reference/app/src/lib/__tests__/authorization.test.tsx`)
- [ ] T001 Red: `should classify and count risk batches using strict greater-than comparison on pre-rounding defect rates` in `app/src/features/quality/domain/__tests__/quality-rules.test.ts` (ref: `.harness/reference/app/src/lib/__tests__/authorization.test.tsx`)
- [ ] T001 Red: `should reject an empty batch list instead of returning zero-valued summary metrics` in `app/src/features/quality/domain/__tests__/quality-rules.test.ts` (ref: `.harness/reference/app/src/lib/__tests__/authorization.test.tsx`)
- [ ] T002 Red: `should render four summary cards and the first twenty batches on initial load` in `app/src/app/dashboard/__tests__/quality-dashboard.test.tsx` (needs: `@tanstack/react-query` and `@testing-library/user-event` pinned in `app/package.json` & `yarn.lock`, `import/no-restricted-paths` in `app/eslint.config.mjs`; ref: `.harness/reference/app/src/app/app/discussions/__tests__/discussions.test.tsx`)

### AC-2

- [ ] T003 Red: `should format defect rates to two decimals and expand precision only when rounding collides with threshold (equal, above, below, and multi-digit delta)` in `app/src/features/quality/domain/__tests__/quality-rules.test.ts` (ref: `.harness/reference/app/src/lib/__tests__/authorization.test.tsx`)
- [ ] T003 Red: `should apply optional row class names while keeping neutral catalog defaults` in `ui/src/components/table/__tests__/table.test.tsx` (ref: `ui/src/components/button/__tests__/button.test.tsx`)
- [ ] T003 Red: `should render middle-page URL pagination with previous, prior, and next links and invoke onPageChange callback when provided` in `ui/src/components/table/__tests__/table.test.tsx` (ref: `ui/src/components/button/__tests__/button.test.tsx`)
- [ ] T003 Red: `should paginate twenty batches per page, filter risk-only batches from page one, and highlight risk batches with dynamic precision` in `app/src/app/dashboard/__tests__/quality-dashboard.test.tsx` (ref: `.harness/reference/app/src/app/app/discussions/__tests__/discussions.test.tsx`)

### AC-3

- [ ] T004 Red: `should parse valid 0 to 100 warning thresholds and reject empty, non-numeric, or out-of-range values` in `app/src/features/quality/domain/__tests__/quality-rules.test.ts` (ref: `.harness/reference/app/src/lib/__tests__/authorization.test.tsx`)
- [ ] T004 Red: `should persist a valid warning threshold across reloads and reject invalid threshold input` in `app/src/app/dashboard/__tests__/quality-dashboard.test.tsx` (ref: `.harness/reference/app/src/app/app/discussions/__tests__/discussions.test.tsx`)

### AC-4

- [ ] T005 Red: `should render the default empty message when omitted and a custom empty message when provided` in `ui/src/components/table/__tests__/table.test.tsx` (ref: `ui/src/components/button/__tests__/button.test.tsx`)
- [ ] T005 Red: `should show the empty risk-batch message when no batches exceed the threshold and restore the full list when cleared` in `app/src/app/dashboard/__tests__/quality-dashboard.test.tsx` (ref: `.harness/reference/app/src/app/app/discussions/__tests__/discussions.test.tsx`)

### AC-5

- [ ] T006 Red: `should show the error fallback without zero placeholders and preserve current filter and page on retry` in `app/src/app/dashboard/__tests__/quality-dashboard.test.tsx` (ref: `.harness/reference/app/src/app/app/discussions/__tests__/discussions.test.tsx`)

### AC-6

- [ ] T007 Red: `should proxy validated quality reads without exposing stand-in details and reject disallowed stand-in requests` in `app/src/app/api/batches/__tests__/quality-routes.test.ts` (ref: `app/src/app/__tests__/connection.test.tsx`)
- [ ] T008 E2E: `QUALITY-01: 비공개 대시보드에서 요약·목록·위험 필터·경고 기준을 확인한다` in `app/e2e/tests/quality-dashboard.spec.ts` (ref: `app/e2e/tests/smoke.spec.ts`)

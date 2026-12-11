# 테스트 작업: 시정조치 등록·수정

### AC-1

- [x] T001 Red: `should support opt-in interactive row click and keyboard activation while leaving non-interactive rows neutral` in `ui/src/components/table/__tests__/table.test.tsx` (ref: `ui/src/components/table/__tests__/table.test.tsx`)
- [x] T001 Red: `should support controlled open state and close on completion in FormDrawer while keeping uncontrolled defaults` in `ui/src/components/form/__tests__/form.test.tsx` (ref: `ui/src/components/form/__tests__/form.test.tsx`)
- [x] T001 Red: `should open the action drawer from a risk batch row without inline row buttons, save a new action, and show the open badge` in `app/src/app/dashboard/__tests__/quality-dashboard.test.tsx` (ref: `app/src/app/dashboard/__tests__/quality-dashboard.test.tsx`)

### AC-2

- [x] T002 Red: `should allow sequential status transitions open to in_progress to done and allow editing details while keeping done` in `app/src/features/quality/domain/__tests__/action-item-rules.test.ts` (ref: `app/src/features/quality/domain/__tests__/quality-rules.test.ts`)
- [x] T002 Red: `should edit an existing action, advance status sequentially, and keep existing actions editable in the full list after falling below the threshold` in `app/src/app/dashboard/__tests__/quality-dashboard.test.tsx` (ref: `app/src/app/dashboard/__tests__/quality-dashboard.test.tsx`)

### AC-3

- [ ] T003 Guard: `should persist created and updated action items atomically to the isolated JSON store and restore the latest record after a stand-in restart` in `app/src/app/api/action-items/__tests__/action-items-routes.test.ts` (ref: `app/src/app/api/batches/__tests__/quality-routes.test.ts`)
  - CLI `slice retire`로 은퇴 처리된 무효 이력이며 검증 단언은 `T009`로 이관됨(감사 추적용 보존, 유효 증거로 취급하지 않음).
- [x] T009 Red: `should reload the latest created and updated action item from an independent fresh JSON store instance after stand-in restart` in `app/src/app/api/action-items/__tests__/action-items-routes.test.ts` (ref: `app/src/app/api/batches/__tests__/quality-routes.test.ts`)

### AC-4

- [x] T004 Red: `should reject creating a new action for a non-risk batch or nonexistent batch id at the API boundary` in `app/src/app/api/action-items/__tests__/action-items-routes.test.ts` (ref: `app/src/app/api/batches/__tests__/quality-routes.test.ts`)
- [x] T004 Red: `should prevent opening a new action on non-risk rows and show the ineligible batch message without creating a record` in `app/src/app/dashboard/__tests__/quality-dashboard.test.tsx` (ref: `app/src/app/dashboard/__tests__/quality-dashboard.test.tsx`)

### AC-5

- [x] T005 Red: `should reject empty or whitespace-only fields and reject skipping or reverting action status transitions` in `app/src/features/quality/domain/__tests__/action-item-rules.test.ts` (ref: `app/src/features/quality/domain/__tests__/quality-rules.test.ts`)
- [x] T005 Red: `should keep the drawer open and show Korean validation messages for blank required fields and invalid status transitions` in `app/src/app/dashboard/__tests__/quality-dashboard.test.tsx` (ref: `app/src/app/dashboard/__tests__/quality-dashboard.test.tsx`)

### AC-6

- [x] T006 Red: `should serialize concurrent creates and updates on the same batch and return 409 with the latest record instead of blindly overwriting` in `app/src/app/api/action-items/__tests__/action-items-routes.test.ts` (ref: `app/src/app/api/batches/__tests__/quality-routes.test.ts`)
- [x] T006 Red: `should preserve draft input on storage error for retry and show the latest record on conflict before optional deliberate resave` in `app/src/app/dashboard/__tests__/quality-dashboard.test.tsx` (ref: `app/src/app/dashboard/__tests__/quality-dashboard.test.tsx`)

### AC-7

- [x] T007 Red: `should validate action-item API contracts with no-store headers, hide stand-in details on failure, and deny disallowed action-item stand-in requests with 403` in `app/src/app/api/action-items/__tests__/action-items-routes.test.ts` (ref: `app/src/app/api/batches/__tests__/quality-routes.test.ts`)
- [x] T008 E2E: `CAPA-01: 위험 배치에서 시정조치를 등록·수정하고 재조회 후 상태를 확인한다` in `app/e2e/tests/capa-actions.spec.ts` (ref: `app/e2e/tests/quality-dashboard.spec.ts`)

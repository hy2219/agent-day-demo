# 구현 계획: 시정조치 등록·수정

**Branch**: `feat/quality-capa-dashboard` | **Spec**: [spec.md](spec.md)

## 요약

비공개 Codespace 포트 `3000`의 `/dashboard` 화면에서 위험 배치에 배치당 한 건의 시정조치(`ActionItem`)를 등록하고, 같은 목록 행에서 기존 시정조치의 담당자·조치 내용·상태(`열림 → 진행 → 완료`)를 수정·확인한다. 참고 저장소 고정본(`hy2219/demo-reference@v0.0.2`)의 `routing`, `api-layer`, `forms`, `local-standins`, `app-tests`, `ui-components`, `e2e` 관행과 004에서 확립한 단방향 계층(`src/app` → `src/features/quality` → 공유 모듈) 및 `ui/` 공용 카탈로그를 그대로 따른다. 브라우저는 동일 출처 `/api/batches`·`/api/action-items`·`/api/action-items/[batchId]`만 호출하고 Next.js 서버 Route Handler가 엄격한 Zod 계약 검증 뒤 미전달 루프백 시험용 서버(`127.0.0.1:3101`)로 전달한다. 시험용 `action_items` 저장소는 Node 파일시스템 원자적 쓰기(같은 디렉터리 임시 파일 + `rename`)와 프로세스 내 직렬 쓰기 큐로 동시 쓰기와 서버 재시작에 안전하게 동작하며, 게이트 파일(`.env.example`, `package.json`, `yarn.lock`, `playwright.config.ts`, `eslint.config.mjs`, `.github/workflows/**`)을 수정하지 않고 기존 `justfile`의 `TMPDIR`·`MOCK_RUN_OWNER` 규칙과 `.gitignore`된 `.scratch/action-items.json` 기본 경로로 테스트·브라우저 실행을 격리한다.

## Codebase analysis

| 관심사 | 기존 코드 | 따를 본보기 (`docs/ARCHITECTURE.md`) |
| --- | --- | --- |
| 대시보드 화면과 목록 | `app/src/app/dashboard/page.tsx`, `app/src/app/dashboard/_components/quality-dashboard.tsx` — 요약 카드 4장, 경고 기준 입력, 위험 배치만 스위치, `Table` 표시 | `app/src/app/dashboard/_components/quality-dashboard.tsx`, `app/src/app/dashboard/__tests__/quality-dashboard.test.tsx` |
| 공용 표(`Table`) | `ui/src/components/table/table.tsx` — `getRowClassName`, `emptyMessage`, `pagination` 지원. 행 클릭·키보드 활성화 옵션 없음 | `ui/src/components/table/table.tsx`, `ui/src/components/table/table.stories.tsx`, `ui/src/components/table/__tests__/table.test.tsx` |
| 공용 패널(`FormDrawer`) | `ui/src/components/form/form-drawer.tsx` — 내부 `useDisclosure`와 필수 `triggerButton`, 영문 `Close` 버튼만 지원. 행 클릭으로 여는 제어형 `open`/`onOpenChange` 미지원 | `ui/src/components/form/form-drawer.tsx`, `ui/src/components/form/form.stories.tsx`, `ui/src/components/form/__tests__/form.test.tsx` |
| 품질 도메인·API | `app/src/features/quality/domain/quality-rules.ts`(`isRiskBatch`, `Batch`), `app/src/features/quality/api/get-batches.ts`, `app/src/lib/api-client.ts`(`GET` 전용), `app/src/lib/react-query.ts`(`QueryConfig`만 존재), `app/src/types/api.ts` | `app/src/features/quality/domain/quality-rules.ts`, `.harness/reference/app/src/features/discussions/api/{create,update}-discussion.ts`, `.harness/reference/app/src/lib/react-query.ts` |
| 서버 Route Handler와 비공개 경계 | `app/src/app/api/batches/route.ts`, `app/src/app/api/summary/route.ts` — 엄격 Zod 검증(`400`), `STANDIN_API_URL` 프록시, `502` 내부 주소 비노출, `Cache-Control: no-store` | `app/src/app/api/batches/route.ts`, `app/src/app/api/batches/__tests__/quality-routes.test.ts` |
| 루프백 시험용 서버와 MSW 핸들러 | `app/mock-server.ts`, `app/src/testing/mocks/handlers/{quality,index}.ts`, `app/src/testing/setup-tests.ts` — 허용 외 경로·메서드 `403` 거부, 읽기 전용 CSV 캐시(`csv-batches.ts`) | `app/src/testing/mocks/handlers/quality.ts`, `app/src/testing/mocks/handlers/index.ts`, `app/mock-server.ts` |
| 브라우저 E2E 및 임시 경로 격리 | `app/e2e/tests/quality-dashboard.spec.ts`, `justfile`(`test-app`/`test-one`은 `TMPDIR="$tool_tmp"`, `e2e-run`은 `MOCK_RUN_OWNER="$browser_tmp" TMPDIR="$browser_tmp"`), `.gitignore`(`.scratch/*`) | `app/e2e/tests/quality-dashboard.spec.ts`, `justfile` |

## Examples to mirror

| 관심사 | 참고 파일 | 출처 | 이 슬라이스 배치 및 적응 |
| --- | --- | --- | --- |
| 공용 `Table` 선택적 행 상호작용 | `ui/src/components/table/table.tsx`, `ui/src/components/table/__tests__/table.test.tsx` | 이 저장소 본보기 | 중립 카탈로그 기본값을 유지한 채 선택적 `onRowClick`, `isRowInteractive`, `getRowAriaLabel`을 추가한다(기존 `table.stories.tsx` 유지). 행 안에 별도 버튼은 두지 않고 상호작용 행만 클릭·`Enter`/`Space` 키보드로 활성화한다. |
| 공용 `FormDrawer` 제어형 열기/닫기 | `ui/src/components/form/form-drawer.tsx`, `ui/src/components/form/__tests__/form.test.tsx` | 이 저장소 본보기 | 기존 비제어(`triggerButton`) 기본값을 유지하면서 선택적 `open`, `onOpenChange`, `closeLabel`, `description`, `returnFocusRef`를 지원해 행 클릭으로 오른쪽 패널을 열고 닫는다(기존 `form.stories.tsx` 유지). |
| 등록·수정 뮤테이션 API | `.harness/reference/app/src/features/discussions/api/create-discussion.ts`, `update-discussion.ts`, `app/src/lib/react-query.ts` | 참고 저장소 / 본보기 | `app/src/features/quality/api/create-action-item.ts`, `update-action-item.ts`와 `app/src/lib/react-query.ts`의 `MutationConfig`, `app/src/lib/api-client.ts`의 `post`·`patch`·구조화 오류(`ApiError`: `status`, `responseBody`). 성공 시 `['batches']` 쿼리를 무효화한다. |
| 등록·수정 패널 컴포넌트 | `.harness/reference/app/src/features/discussions/components/create-discussion.tsx`, `update-discussion.tsx` | 참고 저장소 | `app/src/features/quality/components/action-item-drawer.tsx` — `@repo/ui/form`(`Form`, `FormDrawer`, `InputField`, `TextareaField`, `Select`), `@repo/ui/button`만 사용한다. 로그인·권한(`useUser`, `authorization`)은 복사하지 않는다. |
| 도메인 규칙과 단위 테스트 | `app/src/features/quality/domain/quality-rules.ts`, `app/src/features/quality/domain/__tests__/quality-rules.test.ts` | 이 저장소 본보기 | `app/src/features/quality/domain/action-item-rules.ts`, `app/src/features/quality/domain/__tests__/action-item-rules.test.ts` — `ActionItem` 필수 입력 메시지, 상태 순차 전이(`canTransitionActionStatus`, `getNextActionStatuses`, `assertValidActionItemTransition`)를 순수 함수로 구현한다. |
| 서버 Route Handler 및 검증 프록시 | `app/src/app/api/batches/route.ts`, `app/src/app/api/batches/__tests__/quality-routes.test.ts` | 이 저장소 본보기 | `app/src/app/api/action-items/route.ts`(`POST`), `app/src/app/api/action-items/[batchId]/route.ts`(`PATCH`), 공용 도우미 `app/src/lib/action-item-route.ts`(`hasJsonContentType`, `actionItemNoStoreJson`), `app/src/app/api/action-items/__tests__/action-items-routes.test.ts` — 엄격 Zod 검증, `409` 최신 기록 전달, `422` 도메인 거절 전달, `502` 내부 주소 비노출, `Cache-Control: no-store`. |
| 시험용 서버·영속 저장소 | `app/src/testing/mocks/csv-batches.ts`, `app/src/testing/mocks/handlers/quality.ts`, `app/src/testing/mocks/handlers/index.ts`, `app/mock-server.ts` | 이 저장소 본보기 | `app/src/testing/mocks/action-items-store.ts`(원자적 JSON 파일 저장 + 직렬 큐), `app/src/testing/mocks/handlers/action-items.ts`, `handlers/quality.ts`(`GET /api/batches`에 `actionItem` 결합), `handlers/index.ts` 등록(`app/mock-server.ts`는 기존 `handlers`를 그대로 사용하므로 미변경). `@mswjs/data`는 복사하지 않는다. |
| 브라우저 여정 (`CAPA-01`) | `app/e2e/tests/quality-dashboard.spec.ts` | 이 저장소 본보기 | `app/e2e/tests/capa-actions.spec.ts` — 단일 `CAPA-01` 여정(`MOCK_RUN_OWNER` 소유자 사전 검증 포함), 네트워크 스텁 없음, 기존 `smoke.spec.ts`·`quality-dashboard.spec.ts` 보존. |

## 도메인 모델

용어는 `docs/GLOSSARY.md`를 따르며 모든 시정조치 규칙은 `app/src/features/quality/domain/action-item-rules.ts`의 순수 함수와 불변 값 객체로 둔다. 같은 `quality` 바운디드 컨텍스트 안에 배치해 기존 `quality-rules.ts`(`isRiskBatch`)를 교차 기능 참조 없이 재사용한다.

| 바운디드 컨텍스트 | 애그리거트(루트) | 메서드가 지키는 불변식 | 값 객체 | 도메인 이벤트 | 새 용어 |
| --- | --- | --- | --- | --- | --- |
| `quality` (`app/src/features/quality/`) | **시정조치 (`ActionItem`)** — 식별자 `batchId`(`BATCH-0001`~`BATCH-3240`), 속성 `assignee`, `content`, `status`, `version`, `updatedAt` | 1. **배치당 1건 유일성**: 동일 `batchId`에 중복 시정조치 생성 거절(`409`).<br>2. **신규 등록 자격**: 기존 조치가 없고 현재 경고 기준에서 `isRiskBatch(batch.defectRate, threshold)`가 참인 존재하는 배치만 신규 등록 가능(불가 시 `'이 배치에는 새 시정조치를 등록할 수 없습니다.'`).<br>3. **기존 조치 수정 유지**: 이미 등록된 조치는 기준 변경으로 위험에서 벗어나도 전체 목록에서 열고 수정 가능.<br>4. **필수 입력**: `assignee`·`content`는 공백 제거 후 비어 있으면 거절(`'필수 입력입니다.'`).<br>5. **상태 순차 전이**: 신규 상태는 항상 `'open'`(`열림`). 수정 시 `'open' → 'open' \| 'in_progress'`, `'in_progress' → 'in_progress' \| 'done'`, `'done' → 'done'`만 허용(건너뛰기·되돌리기 시 `'상태는 열림 → 진행 → 완료 순서로만 바꿀 수 있습니다.'`).<br>6. **낙관적 동시성**: 수정 시 `expectedVersion === current.version`일 때만 저장하고 `version + 1`로 증가. 불일치 시 덮어쓰지 않고 `409`와 최신 `ActionItem` 반환. | `ActionStatus` (`'open' \| 'in_progress' \| 'done'`), `ActionStatusLabel` (`'열림' \| '진행' \| '완료'`) | 없음 (단일 애그리거트 트랜잭션) | `시정조치 상태`, `낙관적 동시성 충돌` (기존 `시정조치` 항목 갱신) |

### 동시 쓰기 직렬화와 충돌 처리 (AC-6, Q-006 3a)

- **서버 직렬화**: `app/src/testing/mocks/action-items-store.ts`는 모든 쓰기(`createActionItem`, `updateActionItem`)를 프로세스 내 단일 프로미스 체인 뮤텍스(`enqueueWrite`)로 직렬화한다. 각 쓰기는 최신 파일 상태를 읽고 불변식(신규 중복 여부 또는 `expectedVersion` 일치 여부)을 검증한 뒤, 같은 디렉터리에 고유 임시 파일(`${filePath}.${pid}.${uuid}.tmp`)을 쓰고 `fs.rename`으로 원자적 교체한다.
- **충돌 응답과 화면 보존**:
  - 동일 `batchId`에 대한 동시 등록이 두 번 들어오면 첫 번째만 `201`로 성공하고 두 번째는 `409 Conflict`와 `{ code: 'ACTION_ITEM_CONFLICT', message, latestActionItem }`을 반환한다.
  - 동일 `batchId`에 대한 동시 수정이 같은 `expectedVersion`으로 들어오면 첫 번째만 `200`으로 `version + 1` 저장에 성공하고 두 번째는 `409 Conflict`와 최신 `latestActionItem`을 반환한다.
  - 화면(`ActionItemDrawer`)은 `409` 응답을 받으면 패널을 닫지 않고 사용자가 입력 중인 초안(`assignee`, `content`, `status`)을 그대로 보존한 채 최신 저장 기록(`latestActionItem`의 담당자·조치 내용·상태)을 함께 보여 주고, 사용자가 의도적으로 `"최신 기록을 기준으로 다시 저장"`을 선택했을 때만 최신 `version`으로 재전송한다(무조건 덮어쓰기 금지).
  - 일시적 저장 실패(`502`/`500`) 역시 패널과 입력 초안을 보존하고 오류 안내(`role="alert"`, `"시정조치를 저장하지 못했습니다. 다시 시도해 주세요."`)를 표시해 같은 입력으로 다시 저장할 수 있게 한다.

### 시험용 저장소 격리 및 재시작 복원 (AC-3)

게이트 파일(`.env.example`, `package.json`, `yarn.lock`, `playwright.config.ts`, `.github/workflows/**`)과 `justfile`을 바꾸지 않고 기존 실행 규칙을 재사용한다.

1. **테스트 오버라이드**: `app/src/testing/mocks/action-items-store.ts`의 테스트 도우미(`setActionItemsStorePathForTest`, `reloadActionItemsStoreForTest`, `createActionItemsStore`)로 Vitest 테스트별 격리 파일과 재시작 시뮬레이션을 제어한다.
2. **브라우저 E2E 실행 (`just e2e-run`)**: `justfile`이 이미 `MOCK_RUN_OWNER="$browser_tmp"`와 `TMPDIR="$browser_tmp"`(`.scratch/browser-acceptance.XXXXXX`, 종료 시 자동 삭제)를 `just up` → `mock-server.ts`로 전달하므로, `MOCK_RUN_OWNER`가 설정되면 `join(MOCK_RUN_OWNER, 'action-items.json')`을 사용해 실행마다 깨끗하게 격리한다. `capa-actions.spec.ts`는 시작 전에 `.scratch/mock-server.owner`가 현재 실행의 `browser-acceptance.*` 임시 디렉터리와 일치하는지 사전 검증한다.
3. **Vitest 실행 (`just test-app` / `just test-one`)**: `justfile`이 `TMPDIR="$tool_tmp"`를 전달하며 `setup-tests.ts`가 테스트마다 `os.tmpdir()` 아래 고유 파일 경로를 지정하고 `afterEach`에서 정리한다.
4. **일반 Codespace 실행 (`just up` / `just demo`)**: 워크스페이스 루트 아래 `.gitignore` 대상인 `.scratch/action-items.json`을 기본 경로로 사용해 같은 Codespace에서 시험용 서버를 재시작해도 마지막 저장 기록이 복원된다.

## Modules touched

| 모듈 | 변경 내용 | 단방향 의존성 준수 |
| --- | --- | --- |
| `ui/src/components/table/` | `table.tsx`에 선택적 행 상호작용(`onRowClick`, `isRowInteractive`, `getRowAriaLabel`) 추가, `__tests__/table.test.tsx` 단위 테스트 추가(`table.stories.tsx` 미변경) | 예 (`ui/` 독립 패키지, 도메인 용어 없음) |
| `ui/src/components/form/` | `form-drawer.tsx`에 제어형 `open`/`onOpenChange`·선택적 `triggerButton`·`closeLabel`·`description`·`returnFocusRef` 추가, `__tests__/form.test.tsx` 단위 테스트 추가(`form.stories.tsx` 미변경) | 예 (`ui/` 독립 패키지, 도메인 용어 없음) |
| `app/src/types/api.ts` | `ActionStatus`, `ActionItem` 타입 추가 및 `Batch`에 `actionItem: ActionItem \| null` 확장 | 예 (공유 계층, 하위 의존 없음) |
| `app/src/lib/` | `api-client.ts`에 `post`·`patch`·`ApiError` 추가, `action-item-route.ts`(`hasJsonContentType`, `actionItemNoStoreJson`) 추가, `react-query.ts`에 `MutationConfig` 추가 | 예 (공유 계층) |
| `app/src/features/quality/` | `domain/action-item-rules.ts` + 테스트, `api/create-action-item.ts`, `api/update-action-item.ts`, `components/action-item-drawer.tsx` 추가 | 예 (`features/quality` → 공유 계층만 참조, `connection` 미참조) |
| `app/src/app/api/action-items/` | `route.ts`(`POST`), `[batchId]/route.ts`(`PATCH`), `__tests__/action-items-routes.test.ts` 추가 | 예 (`app` → `features/quality`·공유 계층) |
| `app/src/app/api/batches/` | 미변경 (`route.ts`는 이미 업스트림 배치 JSON 응답을 그대로 전달하며 `handlers/quality.ts`가 `actionItem`을 결합; `quality-routes.test.ts` 미변경) | 예 |
| `app/src/app/dashboard/` | `_components/quality-dashboard.tsx`에 `"클릭하여 시정조치 등록"` 안내, 시정조치 상태 배지 열(행 안 버튼 없음), 행 클릭·키보드 열기 및 `ActionItemDrawer` 연결, `__tests__/quality-dashboard.test.tsx` 통합 테스트 확장 | 예 (`app` → `features/quality`·`@repo/ui`) |
| `app/src/testing/` | `mocks/action-items-store.ts`, `mocks/handlers/action-items.ts`, `mocks/handlers/quality.ts`(배치에 `actionItem` 결합), `mocks/handlers/index.ts`(`actionItemHandlers` 등록; `app/mock-server.ts`는 기존 `handlers` 재사용으로 미변경), `setup-tests.ts`(테스트별 저장소 격리) | 예 (테스트 지원 전용, 제품 코드가 import하지 않음) |
| `app/e2e/tests/capa-actions.spec.ts` | `CAPA-01` 단일 Playwright Chromium 여정(`MOCK_RUN_OWNER` 사전 검증 포함) 추가 | 예 (E2E 계층) |

## 인수 조건별 테스트 전략

| 순서 | Task | AC | 검증 파일·종류 | 예상 Red 및 검증 동작 |
| --- | --- | --- | --- | --- |
| 1 | `T001 Red` | AC-1 | `ui/src/components/table/__tests__/table.test.tsx` (UI 단위), `ui/src/components/form/__tests__/form.test.tsx` (UI 단위), `app/src/app/dashboard/__tests__/quality-dashboard.test.tsx` (화면 통합) | 수직 해피 플로우: `Table` 선택적 행 클릭·키보드(`Enter`/`Space`) 활성화와 비상호작용 행 중립 유지, 제어형 `FormDrawer` 열기·완료 시 닫기, 그리고 `/dashboard`에서 `"클릭하여 시정조치 등록"` 안내·행 안 버튼 없음·위험 배치 행 클릭/키보드 열기·담당자/조치 내용 저장·패널 닫힘·`"열림"` 배지 즉시 표시를 양쪽 계층과 공용 모델 이음매까지 한 번에 검증한다. 초기 배선(`types/api`, `api-client`, `action-item-rules`, `create-action-item`, `action-item-drawer`, `action-items` Route Handler, `action-items-store`·MSW 핸들러)이 함께 들어가므로 `cycle_files` 6개 권고를 넘길 수 있으나, 인위적 빈 자리표시자나 쪼개진 수평 사이클을 만들지 않고 첫 수직 흐름을 완성하기 위한 의도된 묶음이다. |
| 2 | `T002 Red` | AC-2 | `app/src/features/quality/domain/__tests__/action-item-rules.test.ts` (단위), `app/src/app/dashboard/__tests__/quality-dashboard.test.tsx` (화면 통합) | `열림 → 진행 → 완료` 순차 상태 전이 및 완료 상태 내용 수정 규칙과, 대시보드에서 기존 조치 재열기·수정·배지 갱신 및 경고 기준 상향으로 위험에서 벗어난 뒤에도 전체 목록에서 기존 조치를 열고 수정할 수 있음을 검증한다. |
| 3 | `T003 Guard` (CLI 은퇴·무효 이력) | AC-3 | `app/src/app/api/action-items/__tests__/action-items-routes.test.ts` (통합 — 단언은 `T009`로 이관) | 과거 임시 셸 래퍼가 인자(`argv`)를 누락해 실제 테스트가 실행되지 않은 상태로 잘못 기록된 `Guard` 통과 이력이다(직접 실행 시 영속 파일 미구현으로 `ENOENT` 실패, `T003` 제품 커밋 없음). **이 기록은 무효이며 AC-3의 검증 증거로 인정하지 않는다.** 8단계에서 CLI(`slice retire`)로 명시적으로 은퇴 처리(`T009: should reload the latest created and updated action item from an independent fresh JSON store instance after stand-in restart`)했고 검증 단언은 `T009`로 이관되었다. 감사 추적을 위해 작업 줄과 이력만 유지한다(유효 표시 금지). |
| 4 | `T009 Red` | AC-3 | `app/src/app/api/action-items/__tests__/action-items-routes.test.ts` (통합) | `T004`보다 먼저 실행된 실제 AC-3 Red → Green 사이클이다. `POST /api/action-items`와 `PATCH /api/action-items/[batchId]`로 저장한 뒤, 격리된 JSON 저장소 파일에서 임시 파일 잔여 없이 독립된 새 저장소 인스턴스(`createActionItemsStore`)와 재시작 후 재조회(`reloadActionItemsStoreForTest` + `GET /api/batches`)가 마지막 담당자·조치 내용·상태를 그대로 복원함을 검증한다. |
| 5 | `T004 Red` | AC-4 | `app/src/app/api/action-items/__tests__/action-items-routes.test.ts` (통합), `app/src/app/dashboard/__tests__/quality-dashboard.test.tsx` (화면 통합) | 조치가 없는 비위험 배치와 없는 배치 번호에 대한 신규 등록 API 거절, 비위험 행의 진입 없음, 그리고 등록 불가 배치 저장 시 패널에 `"이 배치에는 새 시정조치를 등록할 수 없습니다."`가 보이고 기록이 생기지 않음을 검증한다. |
| 6 | `T005 Red` | AC-5 | `app/src/features/quality/domain/__tests__/action-item-rules.test.ts` (단위), `app/src/app/dashboard/__tests__/quality-dashboard.test.tsx` (화면 통합) | 빈 값·공백뿐인 담당자/조치 내용 거절과 상태 건너뛰기(`열림 → 완료`)·되돌리기(`진행 → 열림`, `완료 → 진행`) 거절, 그리고 패널을 유지한 채 `"필수 입력입니다."` 및 `"상태는 열림 → 진행 → 완료 순서로만 바꿀 수 있습니다."` 안내를 검증한다. |
| 7 | `T006 Red` | AC-6 | `app/src/app/api/action-items/__tests__/action-items-routes.test.ts` (통합), `app/src/app/dashboard/__tests__/quality-dashboard.test.tsx` (화면 통합) | 동일 배치에 대한 반복 동시 등록·동시 수정(`Promise.all`)이 직렬화되어 중복 생성이나 덮어쓰기 없이 `409`와 최신 `latestActionItem`을 반환함과, 화면에서 일시적 저장 실패 시 입력 초안 보존·재시도 및 `409` 충돌 시 입력 초안 보존·최신 기록 표시·의도적 재저장 선택을 검증한다. |
| 8 | `T007 Red` | AC-7 | `app/src/app/api/action-items/__tests__/action-items-routes.test.ts` (통합) | `POST /api/action-items`·`PATCH /api/action-items/[batchId]`의 엄격 Zod 계약 검증(`400`), `Cache-Control: no-store`, 업스트림 실패 시 `502` 및 `127.0.0.1`·`3101`·`STANDIN_API_URL` 비노출, 그리고 시험용 서버의 미허용 경로·메서드(`GET /api/action-items`, `DELETE /api/action-items/BATCH-0003`, `PUT /api/action-items/BATCH-0003`) 기본 `403` 거절을 검증한다. |
| 9 | `T008 E2E` | AC-7 | `app/e2e/tests/capa-actions.spec.ts` (`CAPA-01`, Playwright Chromium) | 실행 중인 앱과 루프백 시험용 서버(`127.0.0.1:3101`, `MOCK_RUN_OWNER` 사전 검증 및 격리된 `action-items.json`)로 위험 배치 행 클릭 등록 → `"열림"` 배지 확인 → 재열기 수정 및 `"진행"` 전이 → 새로고침 복원 → 비위험 행 미진입·내부 주소 비노출·앱 `GET /api/action-items` `405`·시험용 서버 미허용 요청 `403` 거절을 단일 `CAPA-01` 여정으로 검증한다. |

### AC-3 무효 Guard 이력 및 CLI 은퇴·복구 경위

- **원인**: `T003` 실행 당시 임시 셸 래퍼가 인자(`argv`)를 누락해 실제 지정 테스트가 실행되지 않은 채 `Guard` 통과가 잘못 기록되었다. 래퍼 없이 직접 테스트를 실행하면 영속 JSON 저장소가 아직 구현되지 않아 `ENOENT`로 실패하며, `T003` 제품 구현 커밋도 존재하지 않는다.
- **증거 배제**: `.slice-state.json`에 남아 있는 과거 `T003 Guard` 통과 이력은 무효이며 AC-3의 구현·검증 증거로 사용하지 않는다. 상태 파일을 수동 편집하거나 사람 승인이 필요한 `restart`를 쓰지 않고 1단계 계획 정렬(`slice handoff ... 1`)로 복구했다.
- **복구 및 CLI 은퇴 완료**: `tasks.md`의 `### AC-3` 아래 `T009 Red`를 추가해 실제 실패(Red) → 원자적 JSON 영속 저장소 구현 및 통과(Green) → 리뷰를 거쳐 AC-3의 정당한 증거를 확보했고, 8단계에서 CLI `slice retire`로 `T003`을 공식 은퇴 처리하고 단언을 `T009`로 이관했다. `tasks.md`의 `T003` 작업 줄은 감사 추적을 위해 미완료(`- [ ]`) 상태로 보존한다.

### 신규 구현 파일과 검증 테스트 연결

| 구현 파일 | 검증하는 테스트 |
| --- | --- |
| `ui/src/components/table/table.tsx` (선택적 행 상호작용) | `ui/src/components/table/__tests__/table.test.tsx` |
| `ui/src/components/form/form-drawer.tsx` (제어형 `FormDrawer`) | `ui/src/components/form/__tests__/form.test.tsx` |
| `app/src/features/quality/domain/action-item-rules.ts` | `app/src/features/quality/domain/__tests__/action-item-rules.test.ts` |
| `app/src/lib/api-client.ts`, `app/src/lib/action-item-route.ts`, `app/src/lib/react-query.ts`, `app/src/types/api.ts` | `app/src/app/dashboard/__tests__/quality-dashboard.test.tsx`, `app/src/app/api/action-items/__tests__/action-items-routes.test.ts` |
| `app/src/features/quality/api/create-action-item.ts`, `update-action-item.ts`, `components/action-item-drawer.tsx` | `app/src/app/dashboard/__tests__/quality-dashboard.test.tsx` |
| `app/src/app/api/action-items/route.ts`, `[batchId]/route.ts` | `app/src/app/api/action-items/__tests__/action-items-routes.test.ts` |
| `app/src/testing/mocks/action-items-store.ts`, `handlers/action-items.ts`, `handlers/quality.ts` | `app/src/app/api/action-items/__tests__/action-items-routes.test.ts`, `app/e2e/tests/capa-actions.spec.ts` (테스트 지원) |

## 외부 시스템과 mock

- 실제 외부 시스템, 로그인, 이메일, 엑셀 다운로드는 호출하지 않는다.
- `data/manufacturing_defect_dataset.csv`는 읽기 전용을 유지하고, 시정조치(`action_items`)는 `app/src/testing/mocks/action-items-store.ts`와 MSW 핸들러(`handlers/action-items.ts`, `handlers/quality.ts`)가 Vitest와 `app/mock-server.ts`(`127.0.0.1:3101`, 미전달) 모두에서 동일하게 처리한다.
- 새 환경 변수 키를 추가하지 않는다(`app/.env.example` 미변경).

## UI와 문서 및 증거

- 모든 UI 요소는 `@repo/ui` 카탈로그(`table`, `form`, `button`, `badge`, `spinner`, `notifications`)만 사용하며 원시 컨트롤이나 임의 색상을 쓰지 않는다. 표 행 안에는 별도 버튼을 두지 않는다.
- 기존 `ui/src/components/table/table.stories.tsx`와 `ui/src/components/form/form.stories.tsx`는 새 스토리를 추가하지 않고 그대로 유지하며, 새 옵션(`Table` 행 상호작용, 제어형 `FormDrawer`)은 단위 테스트(`table.test.tsx`, `form.test.tsx`)로 검증했다.
- 10단계에서 `Touches:`의 모든 문서(`docs/ARCHITECTURE.md`, `docs/DOMAIN.md`, `docs/GLOSSARY.md`, `docs/FEATURE_MAP.md`)를 구현 기준으로 갱신했다(`docs/FEATURE_MAP.md`에 `CAPA-01` 행과 AC-1~AC-7 검증 연결 추가).
- 상태도·TLA+/Lean 모델: 없음(참고 저장소 관행이 두지 않으며, 3단계 선형 상태 전이와 동시성 직렬화는 단위·동시성 통합 테스트로 직접 검증).

## Human gates

없음 (`Human gates: none`). `.env.example`, `package.json`, `yarn.lock`, `playwright.config.ts`, `eslint.config.mjs`, `tsconfig.json`, `next.config.*`, `.github/workflows/**`를 변경하지 않는다.

## 가정과 근거

- [Q-001·002](../../docs/DOMAIN.md): 담당자·조치 내용 직접 입력, 배치당 1건(`action_count=a`), `열림 → 진행 → 완료` 순차 전이(`status_transitions=a`), 기준 변경 후 기존 조치 수정 유지(`existing_actions=a`), Codespace 재시작 복원(`action_storage=a`), 비공개 소유자 전용(`access=a`).
- [Q-006](../../docs/OPEN_QUESTIONS.md#q-006): `3a. 입력을 보존하고 최신 기록을 확인한 뒤 다시 저장 여부 선택 (추천)`.

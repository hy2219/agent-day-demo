# 구성과 실행 흐름

**`app/`은 비공개 연결 확인 화면(`/`)과 생산 품질 조회·시정조치(CAPA) 대시보드(`/dashboard`)를 제공하는 Next.js App Router 앱이며, 서버가 루프백 시험용 서버(`127.0.0.1:3101`)에서 연결 응답, 원본 CSV(`data/manufacturing_defect_dataset.csv`) 기반 배치·요약 응답, 그리고 로컬 JSON 파일 기반 시정조치(`action_items`)를 읽고 씁니다.**
화면 부품은 공용 UI 패키지 `ui/`(`@repo/ui`, Tailwind 토큰·Storybook)에서 가져다 씁니다. 데이터 저장소(`@mswjs/data`), 사용자 로그인·역할, 삭제·이메일 자동 발송·엑셀 다운로드는 포함하지 않습니다.

```mermaid
flowchart LR
    BROWSER["Codespaces Private<br/>포트 3000 (Ports 탭)"] --> ROUTE
    subgraph APP["app/ (Next.js, 127.0.0.1:3000)"]
        LAYOUT["src/app/layout.tsx<br/>provider.tsx (QueryClientProvider + Notifications)"]
        ROUTE["src/app/page.tsx (/)<br/>src/app/dashboard/page.tsx (/dashboard)"]
        APIROUTE["src/app/api/batches/route.ts<br/>src/app/api/summary/route.ts<br/>src/app/api/action-items/route.ts<br/>src/app/api/action-items/[batchId]/route.ts"]
        FEATURE["src/features/connection/api/get-connection.ts<br/>src/features/quality/{api,components,domain,hooks}/"]
        CLIENT["src/lib/api-client.ts<br/>src/lib/action-item-route.ts<br/>src/lib/react-query.ts"]
        ENV["src/config/env.ts (STANDIN_API_URL)<br/>src/config/paths.ts"]
        LAYOUT --> ROUTE
        ROUTE --> FEATURE
        FEATURE --> CLIENT
        BROWSER -->|"동일 출처 GET /api/batches, /api/summary<br/>POST /api/action-items, PATCH /api/action-items/[batchId]"| APIROUTE
        APIROUTE --> CLIENT
        CLIENT --> ENV
    end
    FEATURE -->|"GET /connection<br/>127.0.0.1:3101 (미전달)"| MOCK["시험용 서버 (127.0.0.1:3101)<br/>app/mock-server.ts (허용 외 403)"]
    CLIENT -->|"GET /api/batches, /api/summary<br/>POST /api/action-items, PATCH /api/action-items/:batchId<br/>127.0.0.1:3101 (미전달)"| MOCK
    MOCK --> HANDLERS["src/testing/mocks/handlers/{connection,quality,action-items}.ts<br/>csv-batches.ts (읽기 전용 CSV)<br/>action-items-store.ts (직렬·원자적 JSON 저장)"]
    VITEST["Vitest (jsdom)"] -->|"같은 핸들러를 프로세스 안에서"| HANDLERS
    HTTPGUARD["scripts/screen-acceptance.test.mjs<br/>just test 실제 HTTP 가드"] -->|"실제 HTTP"| APP
    E2E["app/e2e/tests/{smoke,quality-dashboard,capa-actions}.spec.ts<br/>just accept Playwright Chromium<br/>127.0.0.1:3102 (미전달)"] -->|"로컬 루프백 브라우저"| APP
```

## 폴더

| 위치 | 담는 것 |
| --- | --- |
| `ui/` | 공용 UI 패키지 `@repo/ui`: 디자인 토큰(`tailwind-preset.cjs`, `src/foundations/tokens.stories.tsx`), 부품(`src/components/<name>/`: 컴포넌트·스토리·`index.ts`, 동작 테스트는 `__tests__/`), `Table`·`TablePagination`(`getRowClassName`, `emptyMessage`, `onPageChange`, `previousLabel`, `nextLabel`, 선택적 행 상호작용 `onRowClick`·`isRowInteractive`·`getRowAriaLabel`), 제어형 `FormDrawer`(`open`·`onOpenChange`·`closeLabel`·`description`·`returnFocusRef`, 기존 비제어 `triggerButton` 기본값 유지), Storybook(`.storybook/`, 포트 `6006`) |
| `app/src/app/` | 루트 레이아웃(`layout.tsx`, `AppProvider`·`@/styles/globals.css`), 프로바이더(`provider.tsx`, `QueryClientProvider` + `@repo/ui/notifications`), 연결 확인 페이지(`page.tsx`, `_components/connection-screen.tsx`, `__tests__/connection.test.tsx`), 품질 조회·시정조치 대시보드(`dashboard/page.tsx`, `dashboard/_components/quality-dashboard.tsx`, `dashboard/__tests__/quality-dashboard.test.tsx`), 서버 Route Handler(`api/batches/route.ts`, `api/summary/route.ts`, `api/batches/__tests__/quality-routes.test.ts`, `api/action-items/route.ts`, `api/action-items/[batchId]/route.ts`, `api/action-items/__tests__/action-items-routes.test.ts`) |
| `app/src/features/connection/api/` | 서버 전용 `GET /connection` 요청과 Zod 응답 검증(`get-connection.ts`) |
| `app/src/features/quality/` | 품질 조회·시정조치 API(`api/get-batches.ts`, `api/get-summary.ts`, `api/create-action-item.ts`, `api/update-action-item.ts`), 시정조치 패널(`components/action-item-drawer.tsx`), 도메인 규칙(`domain/quality-rules.ts`, `domain/__tests__/quality-rules.test.ts`, `domain/action-item-rules.ts`, `domain/__tests__/action-item-rules.test.ts`), 브라우저 경고 기준 훅(`hooks/use-warning-threshold.ts`) |
| `app/src/lib/`, `app/src/types/` | 공용 HTTP 클라이언트(`lib/api-client.ts`: `get`/`post`/`patch`, `ApiError`, 브라우저 10초·서버 1초 타임아웃), 시정조치 Route Handler 공용 도우미(`lib/action-item-route.ts`: `hasJsonContentType`, `actionItemNoStoreJson`), TanStack Query 기본 설정(`lib/react-query.ts`: `QueryConfig`, `MutationConfig`), 응답 타입(`types/api.ts`: `Batch`, `QualitySummary`, `ActionStatus`, `ActionItem`) |
| `app/src/config/` | 서버 전용 환경 변수 검증(`env.ts`), 경로 정의(`paths.ts`: `/`·`/dashboard`), 예시 파일(`app/.env.example`) |
| `app/src/testing/` | 테스트 지원: Vitest 설정(`setup-tests.ts`: 테스트별 `action-items.json` 임시 경로 격리 및 정리), 화면 렌더링 도우미(`test-utils.tsx`), MSW 서버(`mocks/server.ts`), 읽기 전용 CSV 로더(`mocks/csv-batches.ts`), 직렬·원자적 JSON 저장소(`mocks/action-items-store.ts`), 핸들러(`mocks/handlers/{connection,quality,action-items,index}.ts`) |
| `app/e2e/tests/`, `app/playwright.config.ts` | Playwright Chromium 세 여정(`smoke.spec.ts` `SKEL-01`, `quality-dashboard.spec.ts` `QUALITY-01`, `capa-actions.spec.ts` `CAPA-01`)과 로컬 미전달 루프백 테스트 포트(`127.0.0.1:3102`) `webServer` 설정 |
| `app/mock-server.ts` | 같은 MSW 핸들러(`GET /connection`, `GET /api/batches`, `GET /api/summary`, `POST /api/action-items`, `PATCH /api/action-items/:batchId`)를 `127.0.0.1:3101` 실제 HTTP 서버로 실행(허용 외 경로·메서드 `403`) |
| `data/` | 읽기 전용 원본 배치 데이터(`manufacturing_defect_dataset.csv`, 3,240행) |
| `scripts/` | 실행 화면 실제 HTTP 가드(`screen-acceptance.test.mjs`, `just test` 포함), 변이 검사(`mutation.mjs`), 기반 테스트 |
| `.devcontainer/devcontainer.json` | Codespaces 포트 `3000`(Private)·`6006`(Storybook, Private) 전달과 포트 `3101` 자동 전달 차단(`onAutoForward: "ignore"`) |
| `.harness/` | 하네스 설정, 코드 규칙, 참고 저장소 고정본 |

## 요청 하나가 지나는 길

1. 외부 접근은 Codespaces 포트 `3000`(Private)이 막는다: GitHub 로그인으로 이 Codespace에 접근할 수 있는 소유자만 `/`와 `/dashboard`를 연다. 앱 안에는 경로를 거르는 프록시나 별도 인증·역할 계층이 없다. `NEXT_PUBLIC_*` 환경 변수를 두지 않아 브라우저에 시험용 서버 주소나 자격 증명이 전달되지 않는다.
2. **연결 확인(`/`)**: `app/src/app/page.tsx`(동적 Server Component, `dynamic = 'force-dynamic'`)가 서버에서 `getConnection()`을 호출한다. `app/src/features/connection/api/get-connection.ts`는 `STANDIN_API_URL`(`http://127.0.0.1:3101` 고정, 사용자명·비밀번호·경로·쿼리·해시 금지)에 `GET /connection`(`cache: 'no-store'`, `redirect: 'error'`, 타임아웃 1초)을 보내고 Zod로 `{ message: string }`을 검증한다. 실패 시 내부 오류나 주소를 숨기고 `"시험용 응답을 불러올 수 없습니다. 잠시 후 다시 열어 주세요."`를 반환하며 `app/src/app/_components/connection-screen.tsx`가 문장만 렌더링한다.
3. **생산 품질 조회 및 시정조치(`/dashboard`)**:
   - `app/src/app/dashboard/page.tsx`(`dynamic = 'force-dynamic'`, `metadata.title = '생산 품질 조회'`)는 서버에서 기본값(`page=1`, `threshold=4.5`, `riskOnly=false`)으로 `getBatchesQueryOptions()`와 `getSummaryQueryOptions()`를 `QueryClient`에 프리페치하고 `HydrationBoundary`로 `<QualityDashboard />`를 감싼다.
   - 브라우저의 `QualityDashboard`(`'use client'`)는 `useBatches`·`useSummary`(TanStack Query, `refetchOnWindowFocus: false`, `retry: false`, `staleTime: 60_000`)로 동일 출처 상대 경로 `GET /api/batches`와 `GET /api/summary`(`app/src/lib/api-client.ts`, 브라우저 타임아웃 10초, `cache: 'no-store'`, `redirect: 'error'`)를 호출한다.
   - 조회 Route Handler(`app/src/app/api/batches/route.ts`, `app/src/app/api/summary/route.ts`)는 쿼리 파라미터를 엄격한(`.strict()`) Zod 스키마로 검증해 잘못된 요청은 `400`(`{ message: '잘못된 품질 조회 요청입니다.' }`)으로 거부하고, 정상 요청만 서버에서 `STANDIN_API_URL`(타임아웃 1초)로 전달한다. `GET /api/batches`는 업스트림 배치 항목의 `actionItem` 필드를 그대로 전달한다. 시험용 서버 실패·시간 초과 시 내부 주소(`127.0.0.1`, `3101`, `STANDIN_API_URL`)를 숨기고 `502`와 `{ message: '배치 품질 정보를 불러오지 못했습니다.' }`를 반환하며 모든 응답에 `Cache-Control: no-store`를 설정한다.
   - 읽기 실패 시 숫자 `0`이나 빈 목록으로 숨기지 않고 `role="alert"` 영역에 `"배치 품질 정보를 불러오지 못했습니다."`와 `"다시 시도"` 버튼을 표시한다. 요약과 목록 중 한쪽만 실패하면 정상 응답 영역은 유지한 채 실패한 영역에만 오류 안내를 표시하고, `"다시 시도"`는 진행 중 중복 요청을 막으면서 현재 필터(`riskOnly`), 쪽(`page`), 경고 기준을 유지해 실패한 요청만 재조회한다.
   - 브라우저별 경고 기준은 `useWarningThreshold`(`useSyncExternalStore`)가 `localStorage` 키 `quality-dashboard.warning-threshold`(기본 `4.5`, 0~100 유효 소수)에서 읽고 동기화한다. 저장 실패 시 현재 세션에는 새 기준을 적용하고 `@repo/ui/notifications` 오류 알림(`"경고 기준 저장 실패"`)을 표시한다.
   - **시정조치(CAPA) 등록·수정 흐름**:
     - 배치 품질 목록 헤더에 `"클릭하여 시정조치 등록"` 안내를 두고, 표의 `"시정조치"` 열에 상태 배지(`"열림"`·`"진행"`·`"완료"`) 또는 `"없음"`을 표시한다. 행 안에는 별도 버튼을 두지 않으며, 위험 배치이거나 기존 시정조치가 있는 행만 `tabIndex={0}`과 `aria-label`(`${batchId} 시정조치 등록|수정`)을 부여해 클릭·`Enter`/`Space`로 오른쪽 제어형 `FormDrawer`(`ActionItemDrawer`)를 연다. 비위험·미등록 행은 상호작용하지 않는다.
     - 브라우저는 `useCreateActionItem`(`POST /api/action-items`)과 `useUpdateActionItem`(`PATCH /api/action-items/[batchId]`)으로 동일 출처 상대 경로만 호출한다(브라우저 타임아웃 10초). 성공 시 `['batches']` 쿼리를 무효화하고 패널을 닫아 행의 배지를 즉시 갱신하며, 패널이 닫힐 때 `returnFocusRef`로 열기 행에 포커스를 복원한다.
     - 쓰기 Route Handler(`app/src/app/api/action-items/route.ts`, `app/src/app/api/action-items/[batchId]/route.ts`)는 `hasJsonContentType`(`application/json`, 선택적 `charset=utf-8`)과 엄격 Zod 스키마(`createActionItemInputSchema`, `updateActionItemInputSchema`, `actionItemBatchIdSchema`)를 검증해 잘못된 요청은 `400`으로 거절하고, 수신 요청 헤더를 전달하지 않은 채 서버에서 `STANDIN_API_URL`(타임아웃 1초)로 전달한다. `409` 충돌(`ACTION_ITEM_CONFLICT` + `latestActionItem`)과 `422` 도메인 거절(`ACTION_ITEM_INELIGIBLE`, `ACTION_ITEM_INVALID_TRANSITION`)은 계약 스키마 검증 뒤 그대로 전달하고, 그 외 업스트림 실패는 내부 주소를 숨긴 `502`로 응답하며 모든 응답에 `Cache-Control: no-store`(`actionItemNoStoreJson`)를 설정한다. 동일 출처 `GET /api/action-items`는 Next.js `405`를 반환한다.
     - 충돌(`409`) 시 `ActionItemDrawer`는 패널을 닫지 않고 작성 중인 입력 초안을 보존한 채 최신 기록(`최신 담당자`, `최신 조치 내용`, `최신 상태`)을 함께 표시하고 기본 `"저장"` 버튼을 비활성화한다. 사용자가 `"최신 기록을 기준으로 다시 저장"`을 의도적으로 눌렀을 때만 `latestActionItem.version` 기준으로 재전송하며, 수정 초안의 상태가 최신 상태로부터 허용된 전이가 아니면 `"상태는 최신 기록에서 선택할 수 있는 값이어야 합니다."`를 표시하고 전송하지 않는다. 일반 저장 실패 시에도 패널과 초안을 유지하며 `"시정조치를 저장하지 못했습니다. 다시 시도해 주세요."`를 표시해 재시도할 수 있게 한다.
4. **시험용 서버, CSV 읽기 및 시정조치 JSON 저장소**:
   - `app/mock-server.ts`는 `127.0.0.1:3101`에만 바인딩되고 전달 포트에서 제외된다. `@mswjs/http-middleware`(v0.10.3)로 MSW v2 핸들러(`GET /connection`, `GET /api/batches`, `GET /api/summary`, `POST /api/action-items`, `PATCH /api/action-items/:batchId`)를 연결하고, 그 외 모든 경로와 메서드(`GET /api/action-items`, `PUT`, `DELETE`, `HEAD` 등)는 `403`으로 거부한다.
   - `app/src/testing/mocks/csv-batches.ts`는 `import.meta.url`에서 워크스페이스 루트(`package.json`의 `workspaces`)를 찾아 `data/manufacturing_defect_dataset.csv`를 읽기 전용으로 한 번 파싱·캐시하며 1행부터 `BATCH-0001`~`BATCH-3240`을 부여한다. `GET /api/batches` 핸들러(`handlers/quality.ts`)는 현재 쪽의 각 배치에 `readActionItem(id)`로 시정조치를 결합한다.
   - `app/src/testing/mocks/action-items-store.ts`는 모든 쓰기(`createActionItem`, `updateActionItem`)를 프로세스 내 단일 프로미스 체인 뮤텍스(`enqueueWrite`)로 직렬화하고, 같은 디렉터리 임시 파일(`${filePath}.${process.pid}.${randomUUID()}.tmp`) 기록 뒤 `fs.rename`으로 원자적 교체한다. 저장 경로 우선순위는 (1) Vitest 테스트별 임시 경로(`setActionItemsStorePathForTest`, `setup-tests.ts`에서 테스트마다 생성·정리), (2) 실행별 격리 경로(`MOCK_RUN_OWNER` 설정 시 `join(MOCK_RUN_OWNER, 'action-items.json')`), (3) 기본 영속 경로(`.scratch/action-items.json`, `.gitignore` 대상, 같은 Codespace에서 시험용 서버 재시작 후 복원)다.
5. **브라우저 자동 확인(`just accept`)**: Playwright `webServer`가 앱을 미전달 로컬 루프백 포트(`127.0.0.1:3102`)에 직접 시작·종료하고 미전달 루프백 시험용 서버(`127.0.0.1:3101`)와 연결해 Chromium 세 여정(`smoke.spec.ts` `SKEL-01`, `quality-dashboard.spec.ts` `QUALITY-01`, `capa-actions.spec.ts` `CAPA-01`)을 실행한다. `just e2e-run`은 실행별 임시 디렉터리(`.scratch/browser-acceptance.*`)와 시험용 서버 소유자 기록(`.scratch/mock-server.owner`, `MOCK_RUN_OWNER`)으로 자신이 시작한 시험용 서버와 임시 디렉터리만 종료 시 정리한다. `capa-actions.spec.ts`는 시작 전에 `.scratch/mock-server.owner`가 현재 실행의 `.scratch/browser-acceptance.*` 임시 디렉터리와 일치하는지 사전 검증해 공유 데모 시험용 서버를 덮어쓰지 않도록 막으며, 각 여정은 합성 화면 본문 PNG를 `.scratch/playwright-evidence/{skel-01-confirmation,quality-01-dashboard,capa-01-dashboard}.png`로 저장한다. CI `e2e` 잡(`.github/workflows/ci.yml`)은 `just accept`가 통과할 때 고정 액션(`actions/upload-artifact@ea165f8d65b6e75b540449e92b4886f43607fa02`, `v4.6.2`, `retention-days: 1`, `include-hidden-files: true`, `if-no-files-found: error`)으로 `skel-01-confirmation.png`를 업로드하도록 구성하며, 로그·트레이스·HTML 리포트·접속 URL·자격 증명은 업로드하지 않는다.

## 의존 규칙 (이 문서가 아니라 검사가 강제합니다)

- `just lint`가 `node .harness/bin/code-rules.mjs`, ESLint flat config(`app/eslint.config.mjs`, `ui/eslint.config.mjs`), `tsc --noEmit`을 실행해 구조와 타입 규칙을 강제한다.
- `app/eslint.config.mjs`의 `import/no-restricted-paths`는 단방향 계층(`src/app` → `src/features` → 공유 모듈 `src/components`·`src/hooks`·`src/lib`·`src/types`·`src/utils`·`src/config`)과 기능 간 격리(`features/connection` ↔ `features/quality` 상호 참조 금지)를 강제한다.
- 구현 코드에는 주석이 없고, 테스트 지원 코드(`app/src/testing/`, `app/mock-server.ts`)는 제품 코드가 import하지 않으며 변이 검사 대상에서 제외된다(`.harness/code-rules.json`, `app/stryker.config.json`).
- Vitest 테스트는 핸들러가 없는 요청을 만나면 실패하며(`app/src/testing/setup-tests.ts`의 `onUnhandledRequest: 'error'`), `app/vitest.config.ts`는 탐색 범위를 `src/**/*.{test,spec}.{ts,tsx}`로 제한해 `app/e2e/tests/`의 Playwright 테스트와 분리한다.

## 설계 특이 사항

- 시험용 서버(`app/mock-server.ts`)는 MSW `GET /connection`, `GET /api/batches`, `GET /api/summary`, `POST /api/action-items`, `PATCH /api/action-items/:batchId` 핸들러만 등록하고 나머지 요청을 모두 `403`으로 거부한다(`GET /api/action-items`, `HEAD`, `PUT`, `DELETE` 및 미허용 경로 포함).
- `getConnection()`은 실패 시 별도 `{ ok: false }` 판별자 대신 동일한 `{ message: string }` 결과(`ConnectionResult`)로 고정 실패 안내 문구를 반환한다.
- `@mswjs/http-middleware@0.10.3` 어댑터와 호환되도록 MSW를 `2.15.0`에 고정했고, `@mswjs/data` 메모리 DB와 인증·역할 계층은 두지 않는다. 시정조치 영속 저장은 Node `fs/promises` 직렬·원자적 JSON 파일(`.scratch/action-items.json` 기본값)로 처리한다.
- `just demo`는 `gh codespace ports`로 포트 `3000` Private과 포트 `3101` 미전달을 사전 검증한 뒤 실행하며, 접속 URL 링크나 자격 증명 없이 Ports 탭의 포트 `3000` 안내만 출력한다.
- `app/playwright.config.ts`는 로그인·역할이 없으므로 `setup` 프로젝트(`auth.setup.ts`)와 `storageState` 없이 단일 `chromium`(`Desktop Chrome`) 프로젝트만 두고 미전달 로컬 루프백 포트(`127.0.0.1:3102`)에서 `webServer`를 실행한다. `just e2e-run`은 실행별 임시 디렉터리(`.scratch/browser-acceptance.*`)와 `.scratch/mock-server.owner`(`MOCK_RUN_OWNER`)로 자신이 시작한 시험용 서버만 `mock:stop`으로 정리한다.

## Exemplars (본보기: 이 파일들을 따라 씁니다)

| 관심사 | 파일 |
| --- | --- |
| 공용 UI 부품 (cva 변형, `asChild`, 스토리, 동작 테스트) | `ui/src/components/button/button.tsx`, `ui/src/components/button/button.stories.tsx`, `ui/src/components/button/__tests__/button.test.tsx`, `ui/src/components/table/table.tsx`, `ui/src/components/table/pagination.tsx`, `ui/src/components/table/__tests__/table.test.tsx`, `ui/src/components/form/form-drawer.tsx`, `ui/src/components/form/__tests__/form.test.tsx` |
| 디자인 토큰과 앱의 Tailwind 설정 | `ui/tailwind-preset.cjs`, `ui/src/foundations/tokens.stories.tsx`, `app/tailwind.config.cjs`, `app/src/styles/globals.css` |
| 라우트 폴더 (동적 서버 페이지, 표시 화면, 화면 통합 테스트) | `app/src/app/page.tsx`, `app/src/app/_components/connection-screen.tsx`, `app/src/app/__tests__/connection.test.tsx`, `app/src/app/dashboard/page.tsx`, `app/src/app/dashboard/_components/quality-dashboard.tsx`, `app/src/app/dashboard/__tests__/quality-dashboard.test.tsx` |
| 루트 레이아웃과 프로바이더 | `app/src/app/layout.tsx`, `app/src/app/provider.tsx` |
| 서버 Route Handler와 검증 프록시 | `app/src/app/api/batches/route.ts`, `app/src/app/api/summary/route.ts`, `app/src/app/api/batches/__tests__/quality-routes.test.ts`, `app/src/app/api/action-items/route.ts`, `app/src/app/api/action-items/[batchId]/route.ts`, `app/src/app/api/action-items/__tests__/action-items-routes.test.ts`, `app/src/lib/action-item-route.ts` |
| API 계층·도메인 규칙·패널·브라우저 설정 훅 | `app/src/lib/api-client.ts`, `app/src/lib/react-query.ts`, `app/src/types/api.ts`, `app/src/features/connection/api/get-connection.ts`, `app/src/features/quality/api/get-batches.ts`, `app/src/features/quality/api/get-summary.ts`, `app/src/features/quality/api/create-action-item.ts`, `app/src/features/quality/api/update-action-item.ts`, `app/src/features/quality/components/action-item-drawer.tsx`, `app/src/features/quality/domain/quality-rules.ts`, `app/src/features/quality/domain/action-item-rules.ts`, `app/src/features/quality/hooks/use-warning-threshold.ts` |
| 서버 전용 환경 변수 검증과 경로 | `app/src/config/env.ts`, `app/src/config/paths.ts`, `app/.env.example` |
| 테스트 지원·CSV 로더·JSON 저장소·MSW v2 핸들러 | `app/src/testing/setup-tests.ts`, `app/src/testing/test-utils.tsx`, `app/src/testing/mocks/server.ts`, `app/src/testing/mocks/csv-batches.ts`, `app/src/testing/mocks/action-items-store.ts`, `app/src/testing/mocks/handlers/connection.ts`, `app/src/testing/mocks/handlers/quality.ts`, `app/src/testing/mocks/handlers/action-items.ts`, `app/src/testing/mocks/handlers/index.ts` |
| 루프백 시험용 HTTP 서버 | `app/mock-server.ts` |
| 실행 화면 실제 HTTP 가드 (`just test`) | `scripts/screen-acceptance.test.mjs` |
| 브라우저 자동 확인 (`just accept`, Playwright Chromium) | `app/playwright.config.ts`, `app/e2e/tests/smoke.spec.ts`, `app/e2e/tests/quality-dashboard.spec.ts`, `app/e2e/tests/capa-actions.spec.ts` |
| 변이 테스트와 실행 명령·Codespaces 설정 | `scripts/mutation.mjs`, `app/stryker.config.json`, `ui/stryker.config.json`, `justfile`, `.devcontainer/devcontainer.json` |

## 참고 프로젝트 관행과 복사하지 않을 것

고정본: `.harness/reference/.harness-ref`의 `hy2219/demo-reference@v0.0.2`. 관행 ID와 구조는 고정본의 `harness.manifest.yml` 및 `docs/ARCHITECTURE.md`를 따르며, 참고 프로젝트의 업무 용어는 가져오지 않는다.

복사하지 않을 것: 브라우저용 `NEXT_PUBLIC_API_URL`, API 포트 전달 안내, `@mswjs/data` 메모리 DB, 인증·역할(`auth.tsx`, `authorization.ts`, `auth.setup.ts`, `storageState`), 토론·댓글 예제, Playwright HTML 리포트·트레이스·로그 아티팩트 업로드. 전달하는 포트는 화면 `3000`(Private)과 Storybook `6006`(Private)이며 로컬 포트 `3101`·`3102`는 미전달 루프백으로 유지하고 시험용 서버 주소나 자격 증명은 브라우저·문서·로그에 남기지 않는다(Q-004).

공용 UI 패키지는 고정본 v0.0.2의 `ui/` 부품(Button, Form·FormDrawer, Input, Textarea, Select, Switch, Dialog, Drawer, Table, Dropdown, Notifications, Spinner, Link)을 현재 안정 의존성으로 옮긴 것이고, 고정본에 없는 Card와 Badge를 더했습니다: Tailwind 4는 `@config`로 고정본과 같은 프리셋(`tailwind-preset.cjs`)을 읽고, Storybook 프레임워크는 `@storybook/nextjs-vite`, 폼 스키마는 앱과 같은 zod 4입니다. `Button`은 `asChild`일 때 자식 요소 하나를 그대로 렌더합니다. 화면에 필요한 부품이 없으면 그 부품을 스토리와 함께 `ui/`에 먼저 만든 뒤 앱에서 가져다 씁니다.

## 품질 조회 및 시정조치(CAPA) 대시보드의 설계 경계

| 관심사 | 관행과 근거 | 이 저장소에 적용한 경계 |
| --- | --- | --- |
| 화면과 읽기·쓰기 요청 | `routing`, `api-layer`, `forms`: 고정본 `app/src/app/app/discussions/page.tsx`, `app/src/features/discussions/api/{get,create,update}-discussion.ts`, `components/{create,update}-discussion.tsx` | `/dashboard` 라우트가 품질 조회와 시정조치(`ActionItemDrawer`) 기능을 함께 조립한다. 브라우저는 동일 출처 `/api/batches`·`/api/summary`·`/api/action-items`·`/api/action-items/[batchId]`만 호출(10초 타임아웃)하고, Route Handler와 서버 프리페치에서만 루프백 시험용 서버(`STANDIN_API_URL`, 1초 타임아웃)에 연결한다. `/`의 연결 확인 화면은 유지한다. |
| 목록·요약·필터·패널 부품 | `ui-components`: 기존 `ui/src/components/{card,badge,button,form,table,spinner,notifications}/` | 공용 `Card`, `Badge`, `Button`, `Form`, `FormDrawer`, `InputField`, `TextareaField`, `Select`, `Switch`, `Spinner`, `Table`을 재사용한다. `Table`은 중립 카탈로그 기본값을 유지한 채 `getRowClassName`, `emptyMessage`, `onRowClick`, `isRowInteractive`, `getRowAriaLabel`을 지원하고, `FormDrawer`는 비제어 기본값을 유지한 채 제어형 `open`·`onOpenChange`·`closeLabel`·`description`·`returnFocusRef`를 지원한다. 표 행 안에는 별도 버튼을 두지 않는다. |
| 시험용 자료와 영속 저장 | `local-standins`: `app/mock-server.ts`, `app/src/testing/mocks/{csv-batches,action-items-store}.ts`, `app/src/testing/mocks/handlers/{quality,action-items}.ts` | `data/manufacturing_defect_dataset.csv`는 읽기 전용으로 파싱·캐시하고, 시정조치(`action_items`)는 직렬 쓰기 큐와 임시 파일+`rename` 원자적 교체로 로컬 JSON 파일(기본 `.scratch/action-items.json`, `MOCK_RUN_OWNER` 실행별 격리, Vitest 테스트별 임시 경로)에 저장한다. `@mswjs/data`와 외부 시스템 연결은 두지 않는다. |
| 검증 | `app-tests`, `e2e`: `app/src/app/__tests__/connection.test.tsx`, `app/src/app/dashboard/__tests__/quality-dashboard.test.tsx`, `app/src/app/api/action-items/__tests__/action-items-routes.test.ts`, `app/e2e/tests/{smoke,quality-dashboard,capa-actions}.spec.ts` | 기존 연결 확인(`SKEL-01`)과 품질 조회(`QUALITY-01`)를 보존하고 시정조치 등록·수정(`CAPA-01`)을 독립 여정으로 검증한다. 브라우저 자동 확인의 런타임 소유자 사전 검증(`MOCK_RUN_OWNER`)·재시작 복원 실증과 Codespaces Private 외부 접근 경계는 서로 별개 계층으로 구분해 확인한다. |

[기능 지도](FEATURE_MAP.md) | [버전](VERSIONS.md) | [질문과 답](OPEN_QUESTIONS.md)

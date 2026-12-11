# 구현 계획: 생산 품질 조회

## 요약

비공개 Codespace 포트 `3000`의 `/dashboard` 화면에서 원본 CSV(`data/manufacturing_defect_dataset.csv`, 3,240행) 기반의 품질 요약 카드 4장(전체 배치 수, 평균 불량률, 위험 배치 수, 평균 다운타임 비율), 20건 단위 배치 목록, “위험 배치만” 필터, 브라우저별 경고 기준(기본 `4.5`, 0~100 범위)을 제공한다. 참고 저장소 고정본(`hy2219/demo-reference@v0.0.2`)의 `routing`, `api-layer`, `local-standins`, `app-tests`, `e2e` 관행과 기존 `ui/` 공용 카탈로그를 따르며, 브라우저는 동일 출처 `/api/batches`·`/api/summary`만 호출하고 Next.js 서버 Route Handler가 미전달 루프백 시험용 서버(`127.0.0.1:3101`)에 연결해 비공개 경계와 허용 목록 외 `403` 거절을 유지한다. 005(`005-capa-actions`)에서 필요한 공용 이음매(`AppProvider`, `api-client`, `react-query`, `paths`, ESLint 계층 규칙, `Table` 행 스타일 확장)만 두고 시정조치(CAPA) 동작·충돌 처리는 004에 포함하지 않는다.

## Codebase analysis

- **기존 화면과 비공개 경계 (`app/src/app/`, `app/src/config/env.ts`, `app/mock-server.ts`)**:
  - 루트 `/`는 서버 컴포넌트(`app/src/app/page.tsx`)로 유지하고 `app/src/app/layout.tsx`만 `AppProvider`(`app/src/app/provider.tsx`)로 감싸 `/dashboard`와 이후 005에서 TanStack Query와 `@repo/ui/notifications`를 공유한다.
  - `app/src/config/env.ts`는 서버 전용 `STANDIN_API_URL`(`http://127.0.0.1:3101` 고정)만 검증하며 `NEXT_PUBLIC_*` 환경 변수를 두지 않는다. 브라우저는 동일 출처 `/api/batches`·`/api/summary`로만 요청하고, Next.js Route Handler(`app/src/app/api/batches/route.ts`, `app/src/app/api/summary/route.ts`)가 쿼리를 Zod로 검증한 뒤 서버에서 `STANDIN_API_URL`로 전달한다. 실패·시간 초과·형식 불일치 시 내부 주소(`127.0.0.1`, `3101`, `STANDIN_API_URL`)를 숨기고 `502`와 `{ message: '배치 품질 정보를 불러오지 못했습니다.' }`를 반환한다.
  - `app/mock-server.ts`는 `src/testing/mocks/handlers/index.ts`의 핸들러만 등록하고 나머지 모든 경로·메서드를 `403`으로 거부한다. 004는 `GET /api/batches`와 `GET /api/summary` 핸들러만 추가하므로 `POST /api/batches`나 미허용 경로는 기존대로 `403`을 유지한다.
- **의존성 및 ESLint 계층 규칙 (`app/package.json`, `yarn.lock`, `app/eslint.config.mjs`)**:
  - `brief.md`에서 승인된 `app/package.json`·`yarn.lock`에 `@tanstack/react-query`(`5.108.7` pinned)를 `dependencies`로 추가한다. 화면 통합 테스트는 기존 `@testing-library/react`의 `fireEvent`를 사용하므로 `@testing-library/user-event`는 `app/package.json`에 추가하지 않는다.
  - `eslint-plugin-import`는 이미 워크스페이스(`eslint-config-next`)에 설치되어 있으므로 `app/eslint.config.mjs`에 참고 저장소의 `import/no-restricted-paths` 구역 규칙(`src/app` → `src/features` → 공유 모듈 `src/components`·`src/hooks`·`src/lib`·`src/types`·`src/utils`·`src/config`, 기능 간 `connection`↔`quality` 상호 참조 금지)을 추가한다.
- **공용 UI 카탈로그 (`ui/src/components/table/`)**:
  - 요약 카드는 `@repo/ui/card`, 위험 배지는 `@repo/ui/badge`, 기준 입력·저장은 `@repo/ui/input`·`@repo/ui/button`·`@repo/ui/form`(`Label`), 위험 배치만 필터는 `@repo/ui/form`(`Switch`), 로딩 표시는 `@repo/ui/spinner`를 그대로 재사용한다.
  - 기존 `ui/src/components/table/table.tsx`는 빈 목록 문구가 `'No Entries Found'`로 고정되어 있고 행 강조 클래스(`getRowClassName`)가 없으며, `pagination.tsx`는 다음 쪽 링크가 `totalPages`로 이동하는 결함과 URL 전용 이동만 지원한다. 초기 대시보드(`T002`)는 기존 기본 `Table`과 `Card`로 구성하고, `T003`에서 중립 카탈로그 기본값(`Previous`·`Next`, 추가 행 클래스 없음)을 유지한 채 도메인 용어 없이 `getRowClassName`과 쪽 이동 수정(중간 쪽 URL 폴백의 이전·직전 쪽·다음 쪽 `currentPage + 1` 링크 및 `onPageChange` 콜백, `previousLabel`·`nextLabel`)을 추가한다. `T005`에서만 기본 `'No Entries Found'`를 유지한 채 `emptyMessage`를 추가하며, 각 공용 확장 시 스토리(`table.stories.tsx`)와 단위 테스트(`__tests__/table.test.tsx`)를 함께 둔다.

## Examples to mirror

| 영역 | 참고 파일 | 이번 슬라이스 배치 및 차이 |
| --- | --- | --- |
| 라우트·프리페치·프로바이더 (`routing`) | `.harness/reference/app/src/app/provider.tsx`, `.harness/reference/app/src/app/app/discussions/page.tsx`, `.harness/reference/app/src/app/app/discussions/_components/discussions.tsx`, `.harness/reference/app/src/config/paths.ts` | `app/src/app/provider.tsx`(인증·devtools·`react-error-boundary` 제외, `QueryClientProvider` + `@repo/ui/notifications`), `app/src/app/layout.tsx`, `app/src/app/dashboard/page.tsx`(`dynamic = 'force-dynamic'`, 기본 기준 4.5 프리페치 후 `HydrationBoundary`), `app/src/app/dashboard/_components/quality-dashboard.tsx`, `app/src/config/paths.ts`. |
| API 계층 (`api-layer`) | `.harness/reference/app/src/lib/api-client.ts`, `.harness/reference/app/src/lib/react-query.ts`, `.harness/reference/app/src/types/api.ts`, `.harness/reference/app/src/features/discussions/api/get-discussions.ts` | `app/src/lib/api-client.ts`(클라이언트는 동일 출처 상대 경로 `/api/...` 타임아웃 10초, 서버 프리페치·프록시는 `env.STANDIN_API_URL` 타임아웃 1초, `cache: 'no-store'`, `redirect: 'error'`; 쿠키·로그인 제외), `app/src/lib/react-query.ts`, `app/src/types/api.ts`, `app/src/features/quality/api/get-batches.ts`, `app/src/features/quality/api/get-summary.ts`, `app/src/features/quality/hooks/use-warning-threshold.ts`(`useSyncExternalStore` 기반 `localStorage` 동기화 및 저장 실패 알림). |
| 서버 Route Handler 및 실패 격리 | `app/src/features/connection/api/get-connection.ts`, `app/src/app/__tests__/connection.test.tsx` | `app/src/app/api/batches/route.ts`, `app/src/app/api/summary/route.ts`(엄격한 Zod 쿼리 검증 실패 시 `400`, 업스트림 실패 시 `502`, 모든 응답 `Cache-Control: no-store`), `app/src/app/api/batches/__tests__/quality-routes.test.ts`. |
| 시험용 서버·CSV 로더 (`local-standins`) | `app/src/testing/mocks/handlers/connection.ts`, `app/src/testing/mocks/handlers/index.ts`, `app/mock-server.ts` | `app/src/testing/mocks/csv-batches.ts`(`import.meta.url`에서 워크스페이스 루트 `package.json`의 `workspaces`를 탐색해 `data/manufacturing_defect_dataset.csv`를 읽기 전용 파싱·캐시), `app/src/testing/mocks/handlers/quality.ts`(동일 리졸버로 서버 `${env.STANDIN_API_URL}/api/*`와 jsdom 상대 `/api/*` 응답, 20건 쪽 나눔과 실패 주입 헬퍼 제공). `@mswjs/data`와 `action_items` 파일 쓰기는 004에서 도입하지 않는다. |
| 단위·화면 통합 테스트 (`app-tests`) | `.harness/reference/app/src/lib/__tests__/authorization.test.tsx`, `.harness/reference/app/src/testing/test-utils.tsx`, `.harness/reference/app/src/app/app/discussions/__tests__/discussions.test.tsx` | `app/src/features/quality/domain/__tests__/quality-rules.test.ts`, `app/src/testing/test-utils.tsx`(`renderApp`, 인증 없음), `app/src/app/dashboard/__tests__/quality-dashboard.test.tsx`. |
| 공용 UI 컴포넌트 (`ui-components`) | `ui/src/components/button/__tests__/button.test.tsx`, `ui/src/components/table/table.tsx`, `ui/src/components/table/table.stories.tsx` | `ui/src/components/table/table.tsx`, `ui/src/components/table/pagination.tsx`, `ui/src/components/table/table.stories.tsx`, `ui/src/components/table/__tests__/table.test.tsx`. |
| 계층 의존성 규칙 (`project-structure`) | `.harness/reference/app/.eslintrc.cjs` | `app/eslint.config.mjs`에 `import/no-restricted-paths` 구역 추가. |
| 브라우저 여정 (`e2e`) | `app/e2e/tests/smoke.spec.ts` | `app/e2e/tests/quality-dashboard.spec.ts`(`QUALITY-01` 단일 여정, 네트워크 스텁 없음, 기존 `smoke.spec.ts` 보존). |

## 도메인 모델

용어는 `docs/GLOSSARY.md`를 따르며 모든 업무 규칙은 `app/src/features/quality/domain/quality-rules.ts`의 순수 함수·불변 값 객체로 둔다.

- **배치 (`Batch`)**: `{ id: string; defectRate: number; downtimePercentage: number }`. 원본 CSV 데이터 1행부터 순서대로 `BATCH-0001`~`BATCH-3240`을 부여하며 원본을 변경하지 않는다.
- **경고 기준 (`WarningThreshold`)**: 기본값 `4.5`, 유효 범위 `0 <= value <= 100`의 유한 숫자. `parseWarningThreshold(input)`은 빈 문자열·숫자 아님·범위 밖 값을 거절하고 `'0~100 사이의 숫자를 입력해 주세요.'`를 반환한다. 브라우저별 `localStorage` 키(`quality-dashboard.warning-threshold`)에 저장·복원한다.
- **위험 배치 판정 (`isRiskBatch(defectRate, threshold)`)**: 반올림 전 원본 값으로 `defectRate > threshold`일 때만 위험 배치다. 기준과 같은 값(`defectRate === threshold`)은 위험이 아니다.
- **불량률 동적 자릿수 표시 (`formatDefectRate(defectRate, threshold)`)** (Q-006 1a): 기본은 소수 둘째 자리(`toFixed(2)`)에 `%`를 붙인다(`defectRate === threshold` 포함). 단 `defectRate !== threshold`인데 `defectRate.toFixed(2) === threshold.toFixed(2)`처럼 반올림 결과가 기준과 같게 보이면 기준 초과·미만 모두 차이가 드러날 때까지 한 자리 이상 소수 자릿수를 늘린다(예: 기준 `4.5`에서 `BATCH-0291` 약 `4.503809` → `'4.504%'`, 미만 경계 `4.496` → `'4.496%'`, 두 자리 이상 차이가 필요한 `4.5003` → `'4.5003%'`).
- **품질 요약 (`QualitySummary`)**: `computeQualitySummary`는 전체 배치의 반올림 전 원본 불량률·다운타임 비율 산술평균(`totalBatches` 3,240, `averageDefectRate` 2.75%, `averageDowntimePercentage` 2.50%)을 계산해 항상 전체 자료 기준을 유지하며, `riskBatchCount`(기본 기준 376)만 반올림 전 엄격한 초과(`defectRate > threshold`)로 계산한다. 빈 배치 목록이 들어오면 0으로 채워진 성공 응답을 만들지 않고 예외로 거절한다.
- **쪽 나눔과 필터 (`readBatches` in `app/src/testing/mocks/handlers/quality.ts`)**: `isRiskBatch`를 사용해 원본 행 순서를 유지한 채 한 쪽에 최대 20건(`pageSize = 20`)을 반환한다. 필터 전환이나 유효한 기준 저장 시 화면은 목록을 1쪽으로 되돌린다.
- **동시 쓰기**: 004는 읽기 전용 CSV 조회와 브라우저 개별 설정만 다루므로 서버 동시 쓰기가 없다. 시정조치 저장 충돌은 005에서만 다룬다.

## 인수 조건별 테스트 전략

| 순서 | Task | AC | 검증 파일·종류 | 예상 동작 |
| --- | --- | --- | --- | --- |
| 1 | `T001 Red` | AC-1 | `app/src/features/quality/domain/__tests__/quality-rules.test.ts` (단위) | 원본 배치의 산술평균(불량률·다운타임 비율), 반올림 전 엄격한 초과(`>`) 위험 판정·위험 배치 수 집계, 빈 배치 목록 입력 시 0으로 채워진 성공 응답 대신 거절함을 각각 분리 검증한다. |
| 2 | `T002 Red` | AC-1 | `app/src/app/dashboard/__tests__/quality-dashboard.test.tsx` (화면 통합) | 기존 기본 `Table`과 `Card`를 사용해 `renderApp` + TanStack Query + MSW CSV 핸들러로 초기 `/dashboard`를 렌더링해 한 줄의 4장 카드(3,240, 2.75%, 376, 2.50%)와 첫 20개 배치(`BATCH-0001`~`BATCH-0020`)를 검증한다. 초기 배선 파일(`provider`, `api-client`, `react-query`, `get-batches`, `get-summary`, 화면 컴포넌트)이 함께 생기므로 `cycle_files` 6개 권고를 약간 넘길 수 있으나 하나의 수직 슬라이스 배선으로 묶는 편이 인위적 분해보다 간결하다. |
| 3 | `T003 Red` | AC-2 | `app/src/features/quality/domain/__tests__/quality-rules.test.ts` (단위), `ui/src/components/table/__tests__/table.test.tsx` (UI 단위), `app/src/app/dashboard/__tests__/quality-dashboard.test.tsx` (화면 통합) | 불량률 동적 자릿수 반올림 경계(기준과 동일·초과·미만·두 자리 이상 확장), 공용 `Table`의 중립 카탈로그 기본값·선택적 행 강조(`getRowClassName`)·중간 쪽 URL 폴백(이전·직전 쪽·다음 쪽 `currentPage + 1` 링크) 대 `onPageChange` 콜백, 그리고 `/dashboard`의 20건 쪽 이동(원본 순서)·“위험 배치만” 필터(1쪽 복귀)·위험 행 빨간 강조와 “위험” 배지·동적 자릿수(`BATCH-0291` `4.504%`)를 검증한다. |
| 4 | `T004 Red` | AC-3 | `app/src/features/quality/domain/__tests__/quality-rules.test.ts` (단위), `app/src/app/dashboard/__tests__/quality-dashboard.test.tsx` (화면 통합) | `parseWarningThreshold`의 0~100 유효 기준 파싱과 빈 값·비숫자·범위 밖 입력 거절, 그리고 `/dashboard`의 유효 기준 저장 시 위험 배치 수·목록 갱신과 재마운트(새로고침) 후 복원, 잘못된 기준 제출 시 기존 값·결과 유지와 “0~100 사이의 숫자를 입력해 주세요.” 표시를 검증한다. |
| 5 | `T005 Red` | AC-4 | `ui/src/components/table/__tests__/table.test.tsx` (UI 단위), `app/src/app/dashboard/__tests__/quality-dashboard.test.tsx` (화면 통합) | 공용 `Table`의 기본 빈 문구(`'No Entries Found'`) 유지 및 사용자 지정 `emptyMessage` 표시와, 위험 배치가 없는 기준(예: `100`)에서 “위험 배치만”을 켜면 “현재 기준에 해당하는 위험 배치가 없습니다.”가 보이고 필터를 끄면 전체 목록으로 돌아감을 검증한다. |
| 6 | `T006 Red` | AC-5 | `app/src/app/dashboard/__tests__/quality-dashboard.test.tsx` (화면 통합) | 요약·목록 읽기 실패 시 숫자 0이나 빈 목록으로 숨기지 않고 “배치 품질 정보를 불러오지 못했습니다.”와 “다시 시도”를 표시하며, 재시도 시 현재 필터와 쪽을 유지해 복구됨을 검증한다. |
| 7 | `T007 Red` | AC-6 | `app/src/app/api/batches/__tests__/quality-routes.test.ts` (Route Handler 통합) | `/api/batches`·`/api/summary` Route Handler가 쿼리를 검증해 `STANDIN_API_URL`로 전달하고, 실패 시 내부 주소(`127.0.0.1`·`3101`·`STANDIN_API_URL`)를 숨기며 `Cache-Control: no-store`로 응답하고, 허용 목록 외 요청이 노출되지 않음을 검증한다. |
| 8 | `T008 E2E` | AC-6 | `app/e2e/tests/quality-dashboard.spec.ts` (`QUALITY-01`, Playwright Chromium) | 실행 중인 앱과 루프백 시험용 서버(`127.0.0.1:3101`)로 `/dashboard`의 요약 카드 4장, 20개 목록, 쪽 이동, 위험 배치만 필터, 기준 변경·새로고침 복원, 내부 주소 비노출, 실패한 `/_next/*` 없음, 시험용 서버의 미허용 경로·메서드 `403` 거절을 한 번의 브라우저 여정으로 검증한다. |

## 외부 시스템과 mock

- 실제 외부 시스템, 사내 로그인, 이메일, 엑셀 다운로드는 호출하지 않는다.
- `data/manufacturing_defect_dataset.csv`는 읽기 전용으로만 로드하고, Vitest와 `app/mock-server.ts`(`127.0.0.1:3101`, 미전달) 모두 동일한 MSW 핸들러(`app/src/testing/mocks/handlers/quality.ts`)를 사용한다. E2E에서는 네트워크 스텁을 두지 않는다.

## UI와 문서 및 증거

- 모든 UI 요소는 `@repo/ui` 카탈로그(`card`, `badge`, `button`, `input`, `form`, `table`, `spinner`, `notifications`)만 사용하며 원시 컨트롤이나 임의 색상을 쓰지 않는다.
- 10단계에서 `Touches:`에 명시된 모든 문서(`docs/ARCHITECTURE.md`, `docs/DOMAIN.md`, `docs/GLOSSARY.md`, `docs/FEATURE_MAP.md`, `docs/VERSIONS.md`)를 구현 기준으로 갱신한다(`docs/FEATURE_MAP.md`에 `QUALITY-01` 행과 AC 검증 연결 추가, `docs/VERSIONS.md`에 `@tanstack/react-query@5.108.7` 고정 버전 기록).

## Human gates

`specs/004-quality-capa-dashboard/brief.md`(Q-006 승인 및 운영 확인 완료)에 명시된 게이트만 변경한다:
- `**/package.json` (`app/package.json` — `@tanstack/react-query@5.108.7` 고정 추가)
- `**/yarn.lock` (`yarn.lock` — 워크스페이스 잠금 파일 갱신)
- `**/eslint.config.*` (`app/eslint.config.mjs` — `import/no-restricted-paths` 계층 규칙 추가)

그 외 게이트 파일(`.github/workflows/**`, `**/tsconfig.json`, `**/next.config.*`, `**/.env.example`, `**/playwright.config.ts`)은 변경하지 않는다.

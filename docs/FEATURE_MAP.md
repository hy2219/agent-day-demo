# 기능 지도

사용자가 할 수 있는 모든 일을 사용자의 말로 적고, 어떻게 들어가는지와 어떻게 검증하는지를 함께 적습니다. 에이전트는 이 표를 보고 앱을 조작합니다.
화면 문구는 테스트가 확인하는 문구 그대로 적습니다. 앱 테스트 경로는 `app/` 기준이며 루트 실행 가드는 `scripts/` 경로로 적습니다.

| ID | 기능 | 진입점 | 사전 조건 | 단계 | 기대하는 증거 | 검사 |
| --- | --- | --- | --- | --- | --- | --- |
| SKEL-01 | 비공개 확인 화면에서 시험용 가짜 응답 한 건 보기 | Codespaces Ports 탭의 포트 `3000` (Private, `/`) | `just demo`로 시험용 서버(`127.0.0.1:3101`, 미전달)와 비공개 화면(`127.0.0.1:3000`) 실행 | Ports 탭에서 포트 `3000`으로 `/`를 엶. 시험용 서버를 중지한 상태에서 `/`를 다시 엶. 허용되지 않은 경로(`/connection`, `/other`)나 쓰기 메서드(`POST /`)로 요청함. | 정상 시 `/`에 머무르며 "시험용 연결 확인"과 "시험용 응답입니다."가 보임. 시험용 서버 중지·오류·잘못된 형식 시 "시험용 연결 확인"과 "시험용 응답을 불러올 수 없습니다. 잠시 후 다시 열어 주세요."가 보이고 시험용 서버 주소나 내부 오류는 표시되지 않음. 화면에 필요한 Next 정적 자산(`/_next/*`) 요청은 모두 성공함. | `src/app/__tests__/connection.test.tsx`, `scripts/screen-acceptance.test.mjs` (`just test`), `e2e/tests/smoke.spec.ts` (`just accept`) |
| QUALITY-01 | 비공개 대시보드에서 배치 품질 요약·목록 조회, 위험 배치 필터링 및 브라우저별 경고 기준 관리 | Codespaces Ports 탭의 포트 `3000` (Private, `/dashboard`) | `just demo`로 시험용 서버(`127.0.0.1:3101`, 미전달, 원본 CSV 3,240행 읽기 전용)와 비공개 화면(`127.0.0.1:3000`) 실행 | `/dashboard`를 열어 요약 카드 4장과 첫 20개 배치를 확인함. "다음 쪽"으로 이동한 뒤 "위험 배치만" 스위치를 켜고 위험 행 강조·"위험" 배지·조건부 소수 자릿수(`BATCH-0291` `4.504%`)를 확인함. "경고 기준" 입력을 0~100 값(예: `100`)으로 저장하고 새로고침해 복원과 빈 위험 목록 문구를 확인한 뒤 필터를 꺼 전체 목록 복귀를 확인함. 잘못된 기준이나 읽기 실패 시 안내 문구와 "다시 시도"를 확인함. | 한 줄에 전체 배치 수 `3,240`, 평균 불량률 `2.75%`, 위험 배치 수 `376`, 평균 다운타임 비율 `2.50%`와 첫 20개(`BATCH-0001`~`BATCH-0020`)가 보임. 필터·기준 변경 시 1쪽으로 복귀하고 위험 배치만 `bg-destructive/10`과 "위험" 배지로 표시됨. 잘못된 기준 입력 시 "0~100 사이의 숫자를 입력해 주세요.", 빈 위험 목록 시 "현재 기준에 해당하는 위험 배치가 없습니다.", 읽기 실패 시 숫자 0이나 빈 목록 대신 "배치 품질 정보를 불러오지 못했습니다."와 "다시 시도"가 보임. 브라우저는 동일 출처 `/api/batches`·`/api/summary`만 호출하며 `127.0.0.1:3101`·`STANDIN_API_URL`을 노출하지 않고 실패한 `/_next/*`가 없으며, 시험용 서버는 허용 외 요청을 `403`으로 거부함. | `src/features/quality/domain/__tests__/quality-rules.test.ts`, `src/app/dashboard/__tests__/quality-dashboard.test.tsx`, `src/app/api/batches/__tests__/quality-routes.test.ts`, `ui/src/components/table/__tests__/table.test.tsx` (`just test`), `e2e/tests/quality-dashboard.spec.ts` (`just accept`) |

## 인수 조건과 검증 연결

### SKEL-01 (`/`)

| AC | 내용 | 자동 검사 |
| --- | --- | --- |
| AC-1 | 소유자가 `/`를 열면 시험용 서버(`127.0.0.1:3101`) 응답을 받아 "시험용 연결 확인"과 "시험용 응답입니다."를 표시 | `src/app/__tests__/connection.test.tsx` (`shows the response from the stand-in on the confirmation screen`), `scripts/screen-acceptance.test.mjs` (`SKEL-01 renders the response through the running screen`, `just test` 실제 HTTP 가드), `e2e/tests/smoke.spec.ts` (`SKEL-01: 확인 화면에 시험용 응답 한 건이 표시된다`, `just accept` Playwright Chromium 여정) |
| AC-2 | 시험용 서버 무응답·오류·형식 불일치·시간 초과 시 "시험용 연결 확인"과 "시험용 응답을 불러올 수 없습니다. 잠시 후 다시 열어 주세요."를 표시하고 내부 주소·오류를 숨김 | `src/app/__tests__/connection.test.tsx` (`reports unavailable and invalid responses without exposing the stand-in: aborted \| non-ok \| invalid \| hanging`) |
| AC-3 | 외부 접근은 Codespaces Private 포트 `3000`이 막고(앱 안 경로 프록시 없음), 화면의 Next 정적 자산(`/_next/*`)은 모두 성공하며, 시험용 서버는 `127.0.0.1:3101` 미전달로 허용 외 요청을 거부하고 브라우저에 시험용 서버 주소나 인증 값을 전달하지 않음 | `e2e/tests/smoke.spec.ts` (`SKEL-01: 확인 화면에 시험용 응답 한 건이 표시된다`, 실패한 `/_next/*` 응답 없음 및 내부 주소 비노출), `scripts/screen-acceptance.test.mjs` (실제 HTTP 가드, 내부 주소 비노출) |

### QUALITY-01 (`/dashboard`)

| AC | 내용 | 자동 검사 |
| --- | --- | --- |
| AC-1 | 원본 CSV 3,240개 배치·기본 경고 기준 4.5에서 한 줄의 요약 카드 4장(3,240, 2.75%, 376, 2.50%)과 첫 20개 배치(`BATCH-0001`~`BATCH-0020`)를 표시하고 빈 배치 목록은 거절 | `src/features/quality/domain/__tests__/quality-rules.test.ts` (산술평균·엄격 초과 판정·빈 목록 거절), `src/app/dashboard/__tests__/quality-dashboard.test.tsx` (`should render four summary cards and the first twenty batches on initial load`) |
| AC-2 | 20건 단위 원본 순서 쪽 이동, "위험 배치만" 필터(1쪽 복귀), 반올림 전 엄격 초과(`>`) 기준 위험 강조·"위험" 배지, 기준과 반올림이 겹칠 때만 확장하는 조건부 소수 자릿수(`BATCH-0291` `4.504%`) | `src/features/quality/domain/__tests__/quality-rules.test.ts` (조건부 소수 자릿수), `ui/src/components/table/__tests__/table.test.tsx` (`getRowClassName`·`TablePagination`), `src/app/dashboard/__tests__/quality-dashboard.test.tsx` (`should paginate twenty batches per page, filter risk-only batches from page one, and highlight risk batches with dynamic precision`) |
| AC-3 | 0~100 유효 경고 기준 저장·같은 브라우저(`localStorage` 키 `quality-dashboard.warning-threshold`) 새로고침·SSR 하이드레이션 복원, 잘못된 입력 시 기존 값·결과 유지 및 "0~100 사이의 숫자를 입력해 주세요." 표시 | `src/features/quality/domain/__tests__/quality-rules.test.ts` (`parseWarningThreshold`), `src/app/dashboard/__tests__/quality-dashboard.test.tsx` (`should persist a valid warning threshold across reloads and reject invalid threshold input`, SSR 하이드레이션 동기화·저장 실패 알림 테스트) |
| AC-4 | 위험 배치가 없는 기준에서 "위험 배치만"을 켜면 "현재 기준에 해당하는 위험 배치가 없습니다."를 표시하고 필터를 끄면 전체 목록 복원 | `ui/src/components/table/__tests__/table.test.tsx` (`emptyMessage`), `src/app/dashboard/__tests__/quality-dashboard.test.tsx` (`should show the empty risk-batch message when no batches exceed the threshold and restore the full list when cleared`) |
| AC-5 | 요약 또는 목록 읽기 실패 시 숫자 0이나 빈 목록 대신 "배치 품질 정보를 불러오지 못했습니다."와 "다시 시도"를 표시하고 재시도 시 현재 필터와 쪽을 유지 | `src/app/dashboard/__tests__/quality-dashboard.test.tsx` (`should show the error fallback without zero placeholders and preserve current filter and page on retry`, 양쪽 실패·요약 단독 실패 재시도 테스트) |
| AC-6 | 비공개 Codespaces 포트 `3000` 경계 상속, `/api/batches`·`/api/summary` 쿼리 검증·`Cache-Control: no-store`·실패 시 내부 주소 비노출, 시험용 서버 허용 외 경로·메서드 `403` 거절 | `src/app/api/batches/__tests__/quality-routes.test.ts` (`should proxy validated quality reads without exposing stand-in details and reject disallowed stand-in requests`), `e2e/tests/quality-dashboard.spec.ts` (`QUALITY-01: 비공개 대시보드에서 요약·목록·위험 필터·경고 기준을 확인한다`) |

## 비공개 접근 실증 기준 (Q-004)

Codespaces 포트 `3000`(Private)에서 실제로 확인한 동작 기준이다. 접속 URL 링크, 사용자 이름, 쿠키·토큰 등 민감 정보는 화면·로그·문서에 남기지 않는다.

- 포트 구성: Codespaces Ports 탭에서 포트 `3000`만 Private으로 열리고 로컬 루프백 포트 `3101`(시험용 서버)과 `3102`(Playwright 로컬 테스트 앱)는 전달되지 않는다. `just demo`는 접속 링크 없이 포트 `3000` 준비 안내만 출력한다.
- 소유자 요청: `GET /`과 `GET /dashboard`는 Codespaces Private 포트 `3000`으로 소유자만 접근한다. 없는 경로는 Next 기본 `404`.
- 익명 요청: 인증 없는 외부 요청은 Codespaces Private 경계가 `302`로 차단해 화면과 `/api/batches`·`/api/summary`에 접근할 수 없다.
- 시험용 서버(`127.0.0.1:3101`): `GET /connection`, `GET /api/batches`, `GET /api/summary`만 허용하며 그 외 경로와 `POST` 등 미허용 메서드는 `403`으로 거부한다.
- 시험용 서버 중지 상태: `/`는 "시험용 응답을 불러올 수 없습니다. 잠시 후 다시 열어 주세요.", `/dashboard`는 "배치 품질 정보를 불러오지 못했습니다."와 "다시 시도"를 표시하며 시험용 서버 주소나 내부 오류 내용은 나타나지 않는다.
- 브라우저 자동 확인 경계: `just accept`의 Playwright Chromium 검사는 로컬 루프백(`127.0.0.1:3102`, `127.0.0.1:3101`)에서 실제 로그인·실제 시스템 연결 없이 두 여정(`SKEL-01`, `QUALITY-01`)을 실행하며, Codespaces Private 외부 접근 경계의 독립 확인을 대체하지 않는다.

## 지름길

| 레시피 | 효과 |
| --- | --- |
| `just up` | 루프백 시험용 서버 시작 (`127.0.0.1:3101`, 미전달) |
| `just demo` | Codespaces 포트 `3000`(Private)·`3101`(미전달) 사전 확인 후 시험용 서버와 비공개 화면(`127.0.0.1:3000`)을 백그라운드 실행하고, Ports 탭의 포트 `3000` 안내만 출력(접속 링크 미출력) |
| `just down` | 비공개 화면과 시험용 서버 모두 중지 |
| `just test` | 공용 UI 테스트(`ui/`), 앱 단위·화면 통합·Route Handler 테스트(`app/src/**`), 실제 HTTP 가드(`scripts/screen-acceptance.test.mjs`)를 포함한 루트 스크립트 테스트 실행 |
| `just accept` | `just lint` 실행 후 Playwright Chromium으로 두 여정(`app/e2e/tests/smoke.spec.ts` `SKEL-01`, `app/e2e/tests/quality-dashboard.spec.ts` `QUALITY-01`)을 로컬 미전달 루프백 포트(`127.0.0.1:3102`, 시험용 서버 `127.0.0.1:3101`)에서 실행하고, 테스트가 직접 시작한 시험용 서버와 실행별 임시 디렉터리를 종료 시 정리함 |

시정조치(CAPA) 등록·수정, 서버 쓰기(`action_items`), 로그인·역할은 포함하지 않는다.

## 검증되지 않은 것

| ID | 빠진 검사 |
| --- | --- |
| SKEL-01, QUALITY-01 | Codespaces Private 외부 접근 경계(소유자 허용·익명 `302` 차단)의 자동 검사(로컬 루프백 브라우저 검사가 대체하지 않으며 Codespaces 실증으로 별도 확인) |

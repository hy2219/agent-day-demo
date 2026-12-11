# 구성과 실행 흐름

**`app/`은 비공개 확인 화면(`/`) 하나를 제공하는 Next.js App Router 앱이며, 서버가 루프백 시험용 서버(`127.0.0.1:3101`)에서 가짜 응답 한 건을 읽어 표시합니다.**
화면 부품은 공용 UI 패키지 `ui/`(`@repo/ui`, Tailwind 토큰·Storybook)에서 가져다 씁니다. 데이터 저장소(`@mswjs/data`)와 사용자 로그인·역할은 포함하지 않습니다.

```mermaid
flowchart LR
    BROWSER["Codespaces Private<br/>포트 3000 (Ports 탭)"] --> ROUTE
    subgraph APP["app/ (Next.js, 127.0.0.1:3000)"]
        ROUTE["src/app/page.tsx<br/>layout.tsx, _components/connection-screen.tsx"]
        ROUTE --> FEATURE["src/features/connection/api/get-connection.ts"]
        FEATURE --> ENV["src/config/env.ts<br/>STANDIN_API_URL (서버 전용)"]
    end
    FEATURE -->|"GET /connection<br/>127.0.0.1:3101 (미전달)"| MOCK["시험용 서버 (127.0.0.1:3101)<br/>app/mock-server.ts (그 외 403)"]
    MOCK --> HANDLERS["src/testing/mocks/handlers/connection.ts<br/>MSW v2 핸들러"]
    VITEST["Vitest (jsdom)"] -->|"같은 핸들러를 프로세스 안에서"| HANDLERS
    HTTPGUARD["scripts/screen-acceptance.test.mjs<br/>just test 실제 HTTP 가드"] -->|"실제 HTTP"| APP
    E2E["app/e2e/tests/smoke.spec.ts<br/>just accept Playwright Chromium<br/>127.0.0.1:3102 (미전달)"] -->|"로컬 루프백 브라우저"| APP
```

## 폴더

| 위치 | 담는 것 |
| --- | --- |
| `ui/` | 공용 UI 패키지 `@repo/ui`: 디자인 토큰(`tailwind-preset.cjs`, `src/foundations/tokens.stories.tsx`), 부품(`src/components/<name>/`: 컴포넌트·스토리·`index.ts`, 동작 테스트는 `__tests__/`), Storybook(`.storybook/`, 포트 `6006`) |
| `app/src/app/` | 루트 레이아웃(`layout.tsx`, `@/styles/globals.css`로 Tailwind와 `ui/` 토큰 적용), 동적 서버 페이지(`page.tsx`), 표시 컴포넌트(`_components/connection-screen.tsx`), 화면 통합 테스트(`__tests__/connection.test.tsx`) |
| `app/src/features/connection/api/` | 서버 전용 `GET /connection` 요청과 Zod 응답 검증(`get-connection.ts`) |
| `app/src/config/` | 서버 전용 환경 변수 검증(`env.ts`), 예시 파일(`app/.env.example`) |
| `app/src/testing/` | 테스트 지원: Vitest 설정(`setup-tests.ts`), MSW 서버(`mocks/server.ts`), 핸들러(`mocks/handlers/`) |
| `app/e2e/tests/`, `app/playwright.config.ts` | Playwright Chromium 단일 여정(`smoke.spec.ts`, `SKEL-01: 확인 화면에 시험용 응답 한 건이 표시된다`)과 로컬 미전달 루프백 테스트 포트(`127.0.0.1:3102`) `webServer` 설정 |
| `app/mock-server.ts` | 같은 MSW 핸들러를 `127.0.0.1:3101` 실제 HTTP 서버로 실행(허용 외 경로·메서드 `403`) |
| `scripts/` | 실행 화면 실제 HTTP 가드(`screen-acceptance.test.mjs`, `just test` 포함), 변이 검사(`mutation.mjs`), 기반 테스트 |
| `.devcontainer/devcontainer.json` | Codespaces 포트 `3000`(Private)·`6006`(Storybook, Private) 전달과 포트 `3101` 자동 전달 차단(`onAutoForward: "ignore"`) |
| `.harness/` | 하네스 설정, 코드 규칙, 참고 저장소 고정본 |

## 요청 하나가 지나는 길

1. 외부 접근은 Codespaces 포트 `3000`(Private)이 막는다: GitHub 로그인으로 이 Codespace에 접근할 수 있는 소유자만 화면을 연다. 앱 안에는 경로를 거르는 프록시가 없다(경로 이름 규칙으로 거르면 Next.js가 만드는 정적 자산 이름까지 막혀 화면이 동작하지 않고, 새 화면·API마다 허용 목록을 고쳐야 한다).
2. `app/src/app/page.tsx`(동적 Server Component, `dynamic = 'force-dynamic'`)가 서버에서 `getConnection()`을 호출한다.
3. `app/src/features/connection/api/get-connection.ts`는 `app/src/config/env.ts`로 검증한 `STANDIN_API_URL`(`http://127.0.0.1:3101` 고정, 사용자명·비밀번호·경로·쿼리·해시 금지)에 `GET /connection`(`cache: 'no-store'`, `redirect: 'error'`, 타임아웃 1초)을 보내고 Zod로 `{ message: string }`을 검증한다. 네트워크 중단, 시간 초과, 비정상 상태 코드, 형식 오류 시 내부 오류나 주소를 노출하지 않고 `"시험용 응답을 불러올 수 없습니다. 잠시 후 다시 열어 주세요."`를 반환한다.
4. `app/src/app/_components/connection-screen.tsx`는 서버가 전달한 문장만 렌더링한다. `NEXT_PUBLIC_*` 환경 변수가 없어 브라우저에 시험용 서버 주소나 자격 증명이 전달되지 않는다.
5. 시험용 서버 `app/mock-server.ts`는 `127.0.0.1:3101`에만 바인딩되고 전달 포트에서 제외된다. `@mswjs/http-middleware`(v0.10.3)로 MSW v2 핸들러(`GET /connection`)를 연결하고, 그 외 모든 경로와 메서드(`POST` 등)는 `403`으로 거부한다.
6. 브라우저 자동 확인(`just accept`)은 Playwright `webServer`로 앱을 미전달 로컬 루프백 포트(`127.0.0.1:3102`)에 직접 시작·종료하고 미전달 루프백 시험용 서버(`127.0.0.1:3101`)와 연결해 `app/e2e/tests/smoke.spec.ts`(`SKEL-01: 확인 화면에 시험용 응답 한 건이 표시된다`) 단일 Chromium 테스트를 실행한다. `just e2e-run`은 실행별 임시 디렉터리(`.scratch/browser-acceptance.*`)와 시험용 서버 소유자 기록(`.scratch/mock-server.owner`)으로 자신이 시작한 시험용 서버와 임시 디렉터리만 종료 시 정리하며, 테스트는 합성 확인 화면 본문만 `.scratch/playwright-evidence/skel-01-confirmation.png`로 저장한다. CI `e2e` 잡은 `just accept`가 통과할 때만 고정 액션(`actions/upload-artifact@ea165f8d65b6e75b540449e92b4886f43607fa02`, `v4.6.2`, `retention-days: 1`, `include-hidden-files: true`, `if-no-files-found: error`)으로 이 단일 PNG(`skel-01-confirmation`)만 업로드하도록 구성하며, 로그·트레이스·HTML 리포트·접속 URL·자격 증명은 업로드하지 않는다.

## 의존 규칙 (이 문서가 아니라 검사가 강제합니다)

- `just lint`가 `node .harness/bin/code-rules.mjs`, ESLint flat config(`app/eslint.config.mjs`), `tsc --noEmit`을 실행해 구조와 타입 규칙을 강제한다.
- 구현 코드에는 주석이 없고, 테스트 지원 코드(`app/src/testing/`, `app/mock-server.ts`)는 제품 코드가 import하지 않으며 변이 검사 대상에서 제외된다(`.harness/code-rules.json`, `app/stryker.config.json`).
- Vitest 테스트는 핸들러가 없는 요청을 만나면 실패하며(`app/src/testing/setup-tests.ts`의 `onUnhandledRequest: 'error'`), `app/vitest.config.ts`는 탐색 범위를 `src/**/*.{test,spec}.{ts,tsx}`로 제한해 `app/e2e/tests/`의 Playwright 테스트와 분리한다.

## 계획 대비 최소 변경 사항

- 시험용 서버(`app/mock-server.ts`)는 MSW `http.get('/connection')` 핸들러만 등록하고 나머지 요청을 모두 `403`으로 거부하므로 허용 요청은 `GET /connection` 하나다(`HEAD /connection`은 허용하지 않음).
- `getConnection()`은 실패 시 별도 `{ ok: false }` 판별자 대신 동일한 `{ message: string }` 결과(`ConnectionResult`)로 고정 실패 안내 문구를 반환한다.
- `@mswjs/http-middleware@0.10.3` 어댑터와 호환되도록 MSW를 `2.15.0`에 고정했고, `@mswjs/data` 메모리 DB, 인증·역할 계층, 공용 UI 카탈로그는 두지 않았다.
- `just demo`는 `gh codespace ports`로 포트 `3000` Private과 포트 `3101` 미전달을 사전 검증한 뒤 실행하며, 접속 URL 링크나 자격 증명 없이 Ports 탭의 포트 `3000` 안내만 출력한다.
- `app/playwright.config.ts`는 로그인·역할이 없으므로 `setup` 프로젝트(`auth.setup.ts`)와 `storageState` 없이 단일 `chromium`(`Desktop Chrome`) 프로젝트만 두고 미전달 로컬 루프백 포트(`127.0.0.1:3102`)에서 `webServer`를 실행한다. `just e2e-run`은 실행별 임시 디렉터리(`.scratch/browser-acceptance.*`)와 `.scratch/mock-server.owner`로 자신이 시작한 시험용 서버만 `mock:stop`으로 정리한다.

## Exemplars (본보기: 이 파일들을 따라 씁니다)

| 관심사 | 파일 |
| --- | --- |
| 공용 UI 부품 (cva 변형, `asChild`, 스토리, 동작 테스트) | `ui/src/components/button/button.tsx`, `ui/src/components/button/button.stories.tsx`, `ui/src/components/button/__tests__/button.test.tsx` |
| 디자인 토큰과 앱의 Tailwind 설정 | `ui/tailwind-preset.cjs`, `ui/src/foundations/tokens.stories.tsx`, `app/tailwind.config.cjs`, `app/src/styles/globals.css` |
| 라우트 폴더 (동적 서버 페이지, 표시 화면, 화면 통합 테스트) | `app/src/app/page.tsx`, `app/src/app/_components/connection-screen.tsx`, `app/src/app/__tests__/connection.test.tsx` |
| 루트 레이아웃 | `app/src/app/layout.tsx` |
| 서버 전용 읽기 요청 | `app/src/features/connection/api/get-connection.ts` |
| 서버 전용 환경 변수 검증 | `app/src/config/env.ts`, `app/.env.example` |
| 테스트 지원과 MSW v2 핸들러 | `app/src/testing/setup-tests.ts`, `app/src/testing/mocks/server.ts`, `app/src/testing/mocks/handlers/connection.ts`, `app/src/testing/mocks/handlers/index.ts` |
| 루프백 시험용 HTTP 서버 | `app/mock-server.ts` |
| 실행 화면 실제 HTTP 가드 (`just test`) | `scripts/screen-acceptance.test.mjs` |
| 브라우저 자동 확인 (`just accept`, Playwright Chromium 단일 여정) | `app/playwright.config.ts`, `app/e2e/tests/smoke.spec.ts` |
| 변이 테스트와 실행 명령·Codespaces 설정 | `scripts/mutation.mjs`, `app/stryker.config.json`, `ui/stryker.config.json`, `justfile`, `.devcontainer/devcontainer.json` |

## 참고 프로젝트 관행과 복사하지 않을 것

고정본: `.harness/reference/.harness-ref`의 `hy2219/demo-reference@v0.0.2`. 관행 ID와 구조는 고정본의 `harness.manifest.yml` 및 `docs/ARCHITECTURE.md`를 따르며, 참고 프로젝트의 업무 용어는 가져오지 않는다.

복사하지 않을 것: 브라우저용 `NEXT_PUBLIC_API_URL`, API 포트 전달 안내, `@mswjs/data` 메모리 DB, 인증·역할(`auth.tsx`, `authorization.ts`, `auth.setup.ts`, `storageState`), 토론·댓글 예제, 첫 화면이 쓰지 않는 `ui/` 부품(필요한 요청이 스토리와 함께 추가), Playwright HTML 리포트·트레이스·로그 아티팩트 업로드. 전달하는 포트는 화면 `3000`(Private) 하나뿐이며 로컬 포트 `3101`·`3102`는 미전달 루프백으로 유지하고 시험용 서버 주소나 자격 증명은 브라우저·문서·로그에 남기지 않는다(Q-004).

공용 UI 패키지는 고정본 v0.0.2의 `ui/` 부품(Button, Form·FormDrawer, Input, Textarea, Select, Switch, Dialog, Drawer, Table, Dropdown, Notifications, Spinner, Link)을 현재 안정 의존성으로 옮긴 것이고, 고정본에 없는 Card와 Badge를 더했습니다: Tailwind 4는 `@config`로 고정본과 같은 프리셋(`tailwind-preset.cjs`)을 읽고, Storybook 프레임워크는 `@storybook/nextjs-vite`, 폼 스키마는 앱과 같은 zod 4입니다. `Button`은 `asChild`일 때 자식 요소 하나를 그대로 렌더합니다. 화면에 필요한 부품이 없으면 그 부품을 스토리와 함께 `ui/`에 먼저 만든 뒤 앱에서 가져다 씁니다.

## 품질 대시보드의 설계 근거

| 관심사 | 관행과 근거 | 이 저장소에 적용할 경계 |
| --- | --- | --- |
| 화면과 읽기·쓰기 요청 | `routing`, `api-layer`: 고정본 `app/src/app/app/discussions/page.tsx`, `app/src/features/discussions/api/get-discussions.ts`, `update-discussion.ts` | `/dashboard` 라우트가 품질 기능을 조립합니다. 브라우저는 비공개 앱과 같은 주소로만 요청하고, 앱 서버에서만 루프백 시험용 서버에 연결합니다(`app/src/config/env.ts`, `app/src/features/connection/api/get-connection.ts`). `/`의 연결 확인은 유지합니다. |
| 조치 양식과 목록 | `forms`, `ui-components`: 고정본 `app/src/features/discussions/components/update-discussion.tsx`; 기존 `ui/src/components/{form,drawer,table,card,badge}/` | 공용 Table, Card, Badge, Switch와 FormDrawer를 재사용합니다. 행으로 열기 등 공용 동작이 필요하면 업무 용어 없는 스토리와 동작 확인을 먼저 둡니다. |
| 시험용 자료와 기록 | `local-standins`: `app/mock-server.ts`, 고정본 `app/src/testing/mocks/db.ts`의 Node 파일 저장·복원 | 읽기는 지정된 CSV, 쓰기는 시험용 파일의 `action_items`만 사용합니다. 실제 시스템과 연결하거나 기록을 커밋하지 않습니다. 자동 확인은 별도 저장 공간을 사용합니다. |
| 검증 | `app-tests`, `e2e`: `app/src/app/__tests__/connection.test.tsx`, `app/e2e/tests/smoke.spec.ts` | 기존 연결 확인을 보존하고 각 새 사용자 여정을 독립적으로 확인합니다. 화면 테스트와 브라우저 확인은 같은 시험용 요청 규칙을 따릅니다. |

[기능 지도](FEATURE_MAP.md) | [버전](VERSIONS.md) | [질문과 답](OPEN_QUESTIONS.md)

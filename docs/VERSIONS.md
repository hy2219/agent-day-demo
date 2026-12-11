# 버전과 공통 실행 기준

버전은 `.harness/toolchain.yml`, 루트 `package.json`·`yarn.lock`(yarn workspace: `app`, `ui`), `app/package.json`, `ui/package.json`, `justfile`, `.github/workflows/ci.yml`에 고정한다.

## 부트스트랩 도구체인

`.harness/bin/bootstrap-tools.sh`가 `.harness/toolchain.yml`의 버전을 세션 전용 디렉터리(`HARNESS_TOOLS`)에 설치한다.

| 도구 | 버전 | 고정하는 곳 | 용도 |
| --- | --- | --- | --- |
| Node.js | 22 (`22.24.0`) | `.harness/toolchain.yml`, `package.json`(`>=22.0.0`), `app/package.json` | 앱·하네스 스크립트·변이 검사·테스트 실행 |
| yarn | 1.22.22 | `.harness/toolchain.yml` | 루트 workspace 잠금 파일 설치(`--frozen-lockfile --ignore-scripts`) |
| just | 1.58.0 | `.harness/toolchain.yml` | 공통 실행 명령(`justfile`) |
| uv | 0.13.9 | `.harness/toolchain.yml` | `spec-kit` CLI 설치 및 실행 |
| spec-kit (`specify-cli`) | v1.4.3 | `.harness/toolchain.yml` | 명세·계획 작업 도구 |
| PyYAML | 6.0.4 | `.harness/toolchain.yml` | 프리셋·스크립트 YAML 파싱 |
| Docker | 호스트 제공(`docker: true`) | `.harness/toolchain.yml` | `just secrets` 비밀 스캔 컨테이너 실행 |

## 앱 패키지 기준 (`app/package.json`, 루트 `yarn.lock`)

| 도구 | 버전 | 고정하는 곳 | 용도 |
| --- | --- | --- | --- |
| `next` | 16.5.1 | `app/package.json`, `yarn.lock` | Next.js App Router 비공개 확인 화면(`/`)·품질 조회 대시보드(`/dashboard`)·Route Handler(`/api/batches`, `/api/summary`) |
| `react`, `react-dom` | 19.3.1 | `app/package.json`, `yarn.lock` | 서버·화면 렌더링 |
| `@tanstack/react-query` | 5.108.7 | `app/package.json`, `yarn.lock` | `/dashboard` 서버 프리페치(`HydrationBoundary`)와 클라이언트 품질 조회 캐시·재시도 |
| `typescript` | 6.0.3 | `app/package.json`, `yarn.lock` | 정적 타입 검사(`tsc --noEmit`) |
| `zod` | 4.6.7 | `app/package.json`, `yarn.lock` | `STANDIN_API_URL` 환경 변수, `/connection` 응답, `/api/batches`·`/api/summary` 쿼리 및 경고 기준 입력 검증 |
| `vitest` | 5.1.2 | `app/package.json`, `yarn.lock`, 루트 `package.json` | 단위·화면 통합·Route Handler 테스트(루트 Stryker 러너와 버전 일치) |
| `vite`, `@vitejs/plugin-react`, `vite-tsconfig-paths`, `jsdom` | 8.4.2 / 6.3.1 / 6.1.1 / 31.0.1 | `app/package.json`, `yarn.lock` | Vitest 실행 환경 및 `@/` 경로 별칭 |
| `@testing-library/react`, `@testing-library/dom`, `@testing-library/jest-dom` | 16.3.3 / 10.4.2 / 8.0.0 | `app/package.json`, `yarn.lock` | 화면 통합 테스트 렌더링·`fireEvent` 상호작용·단언 |
| `msw` | 2.15.0 | `app/package.json`, `yarn.lock` | Vitest·시험용 HTTP 서버 공통 핸들러(MSW v2 호환 고정) |
| `@mswjs/http-middleware`, `express`, `tsx` | 0.10.3 / 5.3.0 / 4.23.15 | `app/package.json`, `yarn.lock` | `app/mock-server.ts` 루프백 HTTP 시험용 서버(`127.0.0.1:3101`) |
| `@playwright/test` | 1.65.2 | `app/package.json`, `yarn.lock` | Chromium 브라우저 자동 확인(`app/playwright.config.ts`, `app/e2e/tests/smoke.spec.ts`, `app/e2e/tests/quality-dashboard.spec.ts`) |
| `eslint`, `eslint-config-next` | 10.16.0 / 16.5.1 | `app/package.json`, `yarn.lock` | flat config(`app/eslint.config.mjs`) 린트 및 `import/no-restricted-paths` 계층 경계 검사 |
| `@repo/ui` | 0.0.1 (workspace) | `app/package.json` | 공용 UI 패키지(`ui/`)의 부품 |
| `tailwindcss`, `@tailwindcss/postcss`, `postcss` | 4.3.5 / 4.3.5 / 8.5.34 | `app/package.json`, `yarn.lock` | `app/src/styles/globals.css`가 `@config`로 `app/tailwind.config.cjs`(ui 프리셋)를 읽음 |

`@mswjs/data`, `@testing-library/user-event`, 시정조치 저장 계층, 인증·역할 라이브러리는 `app/package.json`에 포함하지 않는다.

## 공용 UI 패키지 기준 (`ui/package.json`, 루트 `yarn.lock`)

| 도구 | 버전 | 고정하는 곳 | 용도 |
| --- | --- | --- | --- |
| `@radix-ui/react-slot`, `class-variance-authority`, `clsx`, `tailwind-merge` | 1.5.0 / 0.7.1 / 2.1.1 / 3.7.3 | `ui/package.json`, `yarn.lock` | `asChild`, 변형(`cva`), 클래스 병합(`cn`) |
| `@radix-ui/react-dialog`, `@radix-ui/react-dropdown-menu`, `@radix-ui/react-label`, `@radix-ui/react-switch`, `@radix-ui/react-icons`, `lucide-react` | 1.3.1 / 2.2.1 / 2.1.17 / 1.4.1 / 1.3.2 / 1.87.0 | `ui/package.json`, `yarn.lock` | Dialog·Drawer, Dropdown, Label, Switch, 아이콘 |
| `react-hook-form`, `@hookform/resolvers`, `zod` | 7.92.0 / 7.0.10 / 4.6.7 | `ui/package.json`, `yarn.lock` | Form과 스키마 검증 |
| `zustand`, `nanoid`, `tailwindcss-animate` | 5.1.0 / 6.0.2 / 1.0.7 | `ui/package.json`, `yarn.lock` | 알림 저장소, 알림 id, 열고 닫는 애니메이션 |
| `next` | 16.5.1 | `ui/package.json`(peer·dev) | Link와 Storybook(`@storybook/nextjs-vite`) |
| `tailwindcss`, `@tailwindcss/postcss`, `postcss` | 4.3.5 / 4.3.5 / 8.5.34 | `ui/package.json`, `yarn.lock` | 토큰 프리셋(`tailwind-preset.cjs`)과 Storybook 스타일 |
| `storybook`, `@storybook/nextjs-vite`, `@storybook/addon-docs`, `@storybook/addon-a11y` | 11.0.2 | `ui/package.json`, `yarn.lock` | 부품 카탈로그(`just storybook`, `just build-storybook`) |
| `react`, `react-dom` | 19.3.1 | `ui/package.json`(peer·dev), `yarn.lock` | 앱과 같은 React |
| `vitest`, `@vitejs/plugin-react`, `jsdom`, `@testing-library/react`, `@testing-library/jest-dom` | 5.1.2 / 6.3.1 / 31.0.1 / 16.3.3 / 8.0.0 | `ui/package.json`, `yarn.lock` | 부품 동작 테스트(`just test-ui`) |
| `eslint`, `@eslint/js`, `typescript-eslint`, `eslint-plugin-react-hooks`, `eslint-plugin-storybook` | 10.16.0 / 10.0.1 / 8.75.0 / 7.1.1 / 11.0.2 | `ui/package.json`, `yarn.lock` | flat config(`ui/eslint.config.mjs`), 앱 별칭(`@/`) 가져오기 금지 |
| `typescript` | 6.0.3 | `ui/package.json`, `yarn.lock` | 정적 타입 검사 |

## 루트 변이 검사·보안 도구

| 도구 | 버전 | 고정하는 곳 | 용도 |
| --- | --- | --- | --- |
| `@stryker-mutator/core` | 10.1.1 | `package.json`, `yarn.lock` | `scripts/mutation.mjs` 변이 검사 실행 |
| `@stryker-mutator/vitest-runner` | 10.1.1 | `package.json`, `yarn.lock` | Stryker Vitest 러너 |
| `vitest` | 5.1.2 | `package.json`, `yarn.lock` | 루트 Stryker 러너용 Vitest |
| `gitleaks` | `v8.30.1` (`ghcr.io/gitleaks/gitleaks:v8.30.1`) | `justfile` (`secrets`) | `.gitleaks.toml` 기준 비밀 스캔 |

## 공통 실행 명령 (`justfile`)

`justfile`은 `.harness/config.yml`에 등록된 공통 명령을 제공한다.

- `just install`: 루트 workspace(`app`, `ui`)에서 `yarn install --frozen-lockfile --ignore-scripts`를 실행한다.
- `just lint`: `node .harness/bin/code-rules.mjs`와 `ui/`, `app/`의 `lint`, `check-types`를 실행한다.
- `just format`: `ui/`와 `app/`에서 `lint --fix`를 실행한다.
- `just test`: `test-ui`(`ui/`의 Vitest), `test-app`(`yarn --cwd app --silent test --run`, `app/vitest.config.ts`가 `src/**/*.{test,spec}.{ts,tsx}`만 탐색)과 `test-scripts`(`node --test 'scripts/*.test.mjs'`, 실제 HTTP 가드 `scripts/screen-acceptance.test.mjs` 포함)를 실행한다.
- `just test-one <file>`: `app/e2e/*` 파일은 `just e2e-run`으로 Playwright 단일 실행, 그 외 `app/`·`ui/` 파일은 각 패키지의 Vitest 단일 실행, 루트 스크립트 테스트는 `node --test`로 실행한다.
- `just up` / `just down`: `app/mock-server.ts`(`127.0.0.1:3101`, 미전달)를 중복 기동 없이 준비 확인과 함께 시작·중지(`.scratch/mock-server.pid`, `.scratch/mock-server.owner`)하고, `just down`은 `.scratch/private-screen/app.pid`의 비공개 화면 프로세스도 함께 중지한다.
- `just demo`: Codespaces 환경에서 `gh codespace ports`로 포트 `3000`(Private)과 포트 `3101`(미전달)을 사전 확인한 뒤 시험용 서버와 비공개 화면(`127.0.0.1:3000`)을 백그라운드 실행하고, 접속 링크나 자격 증명 없이 포트 `3000` 준비 안내만 출력한다.
- `just accept`: `just lint`를 실행한 뒤 `just e2e-run`으로 Playwright Chromium 두 여정(`app/e2e/tests/smoke.spec.ts` `SKEL-01`, `app/e2e/tests/quality-dashboard.spec.ts` `QUALITY-01`)을 로컬 미전달 루프백 포트(`127.0.0.1:3102`, 시험용 서버 `127.0.0.1:3101`)에서 실행한다. 실행별 임시 디렉터리(`.scratch/browser-acceptance.*`)를 사용하고, 시험용 서버가 실행 중이 아닐 때만 소유자 표시(`.scratch/mock-server.owner`)와 함께 `just up`으로 시작해 종료 시 자신이 띄운 서버와 임시 디렉터리를 정리한다. 실제 HTTP 가드(`scripts/screen-acceptance.test.mjs`)는 `just test`에서 계속 실행한다.
- `just storybook` / `just build-storybook`: `ui/`의 Storybook을 포트 `6006`에 띄우거나 정적 빌드해 모든 스토리가 렌더되는지 확인한다.
- `just mutation-changed`: `scripts/mutation.mjs`를 실행해 변경된 `app/src`·`ui/src` 파일의 변이 점수가 임계치(기본 70%) 이상인지 검증한다.

## CI 작업 구성 (`.github/workflows/ci.yml`)

`Verify` 워크플로는 `main` 대상 `pull_request`와 `workflow_call`에서 실행되며, 모든 잡이 `actions/checkout@v4` 후 `.harness/bin/bootstrap-tools.sh --github`(`HARNESS_TOOLS=/home/runner/harness-tools`)로 고정 도구체인을 준비한다.

| 잡 | 조건 및 의존 | 실행 내용 |
| --- | --- | --- |
| `static` | 항상 실행 | `app/playwright.config.ts` 존재 여부로 `browser-acceptance` 출력(`true`/`false`)을 설정하고, `just install`, `just lint`, `just secrets`를 실행한다. |
| `unit` | 항상 실행 | `just install`, `just test`를 실행한다. |
| `e2e` | `needs: [static, unit]`, `browser-acceptance == 'true'`일 때만 실행 | `just install`, `yarn --cwd app playwright install --with-deps chromium`, `just accept`를 실행한다. `just accept`가 통과하면 고정 액션(`actions/upload-artifact@ea165f8d65b6e75b540449e92b4886f43607fa02`, `v4.6.2`)으로 합성 확인 화면 본문 PNG 단일 파일(`.scratch/playwright-evidence/skel-01-confirmation.png`)만 아티팩트 이름 `skel-01-confirmation`, `include-hidden-files: true`, `if-no-files-found: error`, `retention-days: 1`로 업로드하도록 구성한다. 로그·트레이스·HTML 리포트·접속 URL·자격 증명은 업로드하지 않으며 `permissions: contents: read` 외 추가 권한을 두지 않는다. 마지막에 `if: always()`로 `just down`을 실행한다. |
| `ci` | `if: always()`, `needs: [static, unit, e2e]` | 집계 게이트. `static`과 `unit`의 `success`를 항상 요구하고, `browser-acceptance == 'true'`이면 `e2e`의 `success`까지 요구한다. |

## 주의할 점

| 항목 | 원인 | 대응 |
| --- | --- | --- |
| Stryker와 루트 `package.json` | Stryker를 앱 패키지에 두면 앱 잠금 파일이 변한다 | Stryker는 루트 `package.json`에만 두고 `scripts/mutation.mjs`가 `app/`에서 루트 `node_modules/.bin/stryker`를 실행한다. |
| 루트 `vitest` 버전 일치 | Stryker 러너는 루트 `vitest`를 쓰고 테스트는 앱 `vitest`를 import한다 | 루트 `package.json`의 `vitest`(`5.1.2`)는 `app/package.json`의 `vitest` 버전과 같게 유지한다. |
| Stryker와 동적 라우트 대괄호 | `[id]` 같은 경로가 glob 문자 묶음으로 해석된다 | `scripts/mutation.mjs`의 `literalGlob`이 `[`와 `]`를 `[[]`, `[]]`로 감싼다. |
| `yarn --ignore-scripts` | 설치 스크립트가 실행되지 않아 Playwright 브라우저가 자동 설치되지 않는다 | 브라우저 설치가 필요한 환경에서는 `just install-browsers` 또는 CI의 `playwright install --with-deps chromium`을 실행한다. |
| `@mswjs/http-middleware`와 MSW | HTTP 미들웨어 `0.10.3`은 MSW `handleRequest` Node API를 사용하지만 MSW 3에서는 해당 API가 제거되었고 호환 어댑터 대안이 없다 | 같은 핸들러를 Vitest와 실제 HTTP 시험용 서버에서 쓰기 위해 MSW v2 호환 버전 `2.15.0`을 고정한다. Node `22.24.0`과 함께 동작한다. |

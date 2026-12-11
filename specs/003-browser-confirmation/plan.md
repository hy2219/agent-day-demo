# 구현 계획: 브라우저 자동 확인

## 요약

고정 참고 저장소의 `e2e` 관행을 따라 `app/playwright.config.ts`와 `app/e2e/tests/smoke.spec.ts`를 추가하고, `app/package.json`·`app/yarn.lock`에 `@playwright/test` 현행 안정 버전을 직접 고정(pinned) `devDependency`로 추가한다. 실제 로그인·외부 데이터 없이 로컬 미전달 루프백 테스트 포트에서 앱 서버를 띄우고 `just up` 루프백 시험용 서버(`127.0.0.1:3101`)와 연결해 `SKEL-01` 단일 여정 및 표본 비허용 경로 거절을 Chromium으로 검증한다. GitHub PR 기본 이미지 첨부가 허용되지 않으므로 `.github/workflows/ci.yml`의 `e2e` 잡을 수정해 참고 관행(`actions/upload-artifact@v4`)으로 UI 증거 단일 파일(`.scratch/playwright-evidence/skel-01-confirmation.png`, `include-hidden-files: true`)만 아티팩트로 업로드한다.

## Codebase analysis

- **CI 워크플로 (`.github/workflows/ci.yml`, `.github/workflows/copilot-setup-steps.yml`)**:
  - `ci.yml`의 `static` 잡이 `app/playwright.config.ts` 존재 여부로 `browser-acceptance=true`를 출력하고, `e2e` 잡이 `just install` → `yarn --cwd app playwright install --with-deps chromium` → `just accept` → `if: always()` `just down`을 이미 수행한다. `ci` 집계 잡도 `browser-acceptance == 'true'`일 때 `e2e` 성공을 요구한다.
  - `copilot-setup-steps.yml`도 `hashFiles('**/playwright.config.ts') != ''` 조건으로 Chromium 설치를 이미 수행하며 변경하지 않는다.
  - 다만 GitHub PR 기본 이미지 첨부가 거절되므로 **`.github/workflows/ci.yml`을 수정한다**. `e2e` 잡(`just down` 이후)에 참고 저장소(`.harness/reference/.github/workflows/ci.yml`)의 `actions/upload-artifact@v4` 단계를 추가하되, 업로드 경로는 정확히 `.scratch/playwright-evidence/skel-01-confirmation.png` 단일 파일만 지정하고 `.scratch/`가 숨김 디렉터리이므로 `include-hidden-files: true`를 설정한다. 트레이스·HTML 리포트(`playwright-report/`)·로그·`mocked-db.json`·비공개 URL은 업로드하지 않으며, 워크플로의 `permissions: contents: read` 외 추가 접근 권한은 부여하지 않는다.
- **공통 실행 명령 (`justfile`)과 시험용 서버 생명주기 (`app/package.json`)**:
  - `just accept`는 `app/playwright.config.ts`가 존재하면 `just up` 실행 후 `yarn --cwd app --silent playwright test`를 호출한다.
  - 현재 `app/package.json`의 `mock:start`는 기존 PID 확인 없이 `tsx mock-server.ts`를 중복 기동해 `.mock-server.pid`를 덮어쓸 수 있고, `just accept`는 로컬 실행 종료 시 자신이 띄운 시험용 서버를 정리하지 않으며 준비 확인(readiness check)도 없다.
  - `app/package.json`의 `mock:start`/`mock:stop`은 이미 실행 중인 관리 대상 시험용 서버가 있으면 중복 기동하지 않도록 안전하게 유지하고, `justfile`의 `accept`는 시험용 서버가 이미 실행 중인지 확인한 뒤 필요할 때만 `just up`을 호출·준비 확인(`http://127.0.0.1:3101/connection`)하고 자신이 시작한 경우에만 종료 시 `trap`으로 `just down`을 실행한다. `app/playwright.config.ts`는 `just up`을 호출하지 않아 중복 기동과 미관리 자식 프로세스를 방지한다.
- **린트·타입 검사 (`app/tsconfig.json`, `app/eslint.config.mjs`)**:
  - `app/tsconfig.json`의 `**/*.ts`가 `app/playwright.config.ts`와 `app/e2e/tests/smoke.spec.ts`를 포함하므로 `@playwright/test`가 `app/package.json`의 직접 고정 의존성으로 필요하다.
  - `app/playwright.config.ts`는 `reporter: 'list'`(`slice.mjs` 9단계가 stdout의 테스트 제목을 확인)와 `outputDir: '../.scratch/playwright-results'`(`.scratch/`는 `.gitignore` 대상이자 `app/` 외부)를 사용해 `app/` 내부에 HTML 리포트나 결과 폴더를 만들지 않으므로 `app/eslint.config.mjs`를 변경하지 않는다.
- **생성 파일 제외 및 테스트 러너 분리 (`.gitignore`, `app/vitest.config.ts`)**:
  - Next.js 실행 시 자동 생성되는 `app/next-env.d.ts`는 커밋하지 않도록 `.gitignore`에 명시한다.
  - `app/e2e/tests/smoke.spec.ts`가 추가되므로 `app/vitest.config.ts`의 테스트 탐색 범위를 `src` 하위(`src/**/*.{test,spec}.{ts,tsx}`)로 제한해 Vitest가 Playwright 스모크 테스트를 실행하지 않도록 한다.

## Examples to mirror

참고 저장소 고정본(`hy2219/demo-reference@v0.0.1`, `.harness/reference/`):

| 영역 | 참고 파일 | 이번 슬라이스 배치 및 차이 |
| --- | --- | --- |
| `e2e` 설정 | `.harness/reference/app/playwright.config.ts` | `app/playwright.config.ts`. 실제 로그인·역할이 없으므로 `setup` 프로젝트(`auth.setup.ts`)와 `storageState`를 두지 않고 단일 `chromium`(`Desktop Chrome`) 프로젝트만 구성한다. 전달 포트 `3000`과 충돌하지 않도록 미전달 로컬 루프백 포트(예: `127.0.0.1:3102`)에서 `webServer`(`yarn dev --hostname 127.0.0.1 --port 3102`, `reuseExistingServer: false`, `STANDIN_API_URL=http://127.0.0.1:3101`, `NEXT_TELEMETRY_DISABLED=1`)를 직접 시작·종료한다. `reporter: 'list'`, `outputDir: '../.scratch/playwright-results'`를 사용한다. |
| `e2e` 스모크 여정 | `.harness/reference/app/e2e/tests/smoke.spec.ts` | `app/e2e/tests/smoke.spec.ts`. 승인된 `SKEL-01` 정확 제목(`SKEL-01: 확인 화면에 시험용 응답 한 건이 표시된다`)으로 단일 여정만 검증한다. 로그인·토론·댓글·데이터 생성기 없이 `/` 방문 → 제목·응답 문구·내부 주소 비노출 확인 → 표본 비허용 앱 경로(`/other`, `/connection`) `403` 및 `Cache-Control: no-store` 거절을 확인한다. |
| 의존성 고정 | `.harness/reference/app/package.json` | `app/package.json`, `app/yarn.lock`. `@playwright/test` 현행 안정 버전을 `devDependencies`에 정확 버전(pinned, `^`/`~` 없음)으로 추가한다. |
| CI UI 증거 업로드 | `.harness/reference/.github/workflows/ci.yml` | `.github/workflows/ci.yml`의 `e2e` 잡에 `actions/upload-artifact@v4` 단계를 추가한다. 참고본의 `app/playwright-report/`·`app/mocked-db.json` 대신 정확히 `.scratch/playwright-evidence/skel-01-confirmation.png` 단일 경로만 업로드하고, `.scratch/`가 숨김 디렉터리이므로 `include-hidden-files: true`를 설정한다. 트레이스·리포트·로그·비공개 URL은 제외하고 `permissions: contents: read` 외 추가 권한은 두지 않는다. |

## 도메인 모델

업무 데이터, 애그리거트, 값 객체, 도메인 이벤트, 동시 쓰기 없음.

## 인수 조건별 테스트 전략

| 순서 | Task | AC | 검증 파일·종류 | 예상 동작 |
| --- | --- | --- | --- | --- |
| 1 | `T001 E2E` | AC-1 | `app/e2e/tests/smoke.spec.ts` (`SKEL-01: 확인 화면에 시험용 응답 한 건이 표시된다`, Playwright Chromium 단일 여정) | `just up` 루프백 시험용 서버(`127.0.0.1:3101`)와 Playwright `webServer` 로컬 미전달 루프백 포트(`127.0.0.1:3102`)로 `/`를 열어 “시험용 연결 확인”·“시험용 응답입니다.” 표시와 내부 주소 비노출을 확인하고, 표본 비허용 경로(`/other`, `/connection`)의 `403`(`Cache-Control: no-store`) 거절을 검증한다. 어느 하나라도 어긋나면 해당 단언이 실패한다. |

## 외부 시스템과 mock

- 외부 시스템 호출·실제 로그인·실제 CSV 데이터는 사용하지 않는다.
- `just up`으로 실행되는 루프백 시험용 서버(`app/mock-server.ts`, `127.0.0.1:3101`, 미전달)만 사용하며 네트워크 스텁(`page.route` 등)으로 대체하지 않는다.

## UI와 문서 및 증거

- 제품 화면(`app/src/**`)은 변경하지 않는다.
- **UI 증거 스크린샷**: 정상 `/` 화면 렌더링이 검증된 직후(비허용 경로 요청 전) 페이지 본문만 캡처(`page.screenshot`)해 `.scratch/playwright-evidence/skel-01-confirmation.png`(git 미추적) 단일 파일로 저장한다. 스크린샷에는 합성 성공 모의 화면 본문(“시험용 연결 확인”, “시험용 응답입니다.”)만 담으며, 비공개 Codespaces URL·브라우저 크롬·로그인 화면·자격 증명·트레이스·로그는 절대 포함하지 않는다. GitHub PR 기본 이미지 첨부가 허용되지 않으므로 `.github/workflows/ci.yml`의 `e2e` 잡이 `actions/upload-artifact@v4`(`include-hidden-files: true`, `path: .scratch/playwright-evidence/skel-01-confirmation.png` 단일 경로)로 이 파일 하나만 업로드한다.
- 10단계에서 `docs/FEATURE_MAP.md`(`SKEL-01`에 `app/e2e/tests/smoke.spec.ts` 추가 및 `검증되지 않은 것` 갱신), `docs/VERSIONS.md`(`@playwright/test` 고정 버전과 `just accept` 브라우저 실행 갱신), `docs/ARCHITECTURE.md`(Playwright/e2e 구성 및 본보기 추가)를 구현 기준으로 갱신한다.

## Human gates

Q-004에서 이미 승인된 게이트만 사용한다(`specs/001-common-foundation/brief.md`):
- `.github/workflows/**` (`.github/workflows/ci.yml` — `e2e` 잡에 `actions/upload-artifact@v4`로 `.scratch/playwright-evidence/skel-01-confirmation.png` 단일 파일만 업로드; `include-hidden-files: true`, 트레이스·로그·비공개 URL·추가 권한 없음)
- `**/package.json` (`app/package.json` — `@playwright/test` 직접 고정 의존성 및 안전한 `mock:start`/`mock:stop`)
- `**/yarn.lock` (`app/yarn.lock` — 잠금 파일 갱신)
- `**/playwright.config.ts` (`app/playwright.config.ts` — Playwright 설정)

운영 확인(Operator check): `.github/workflows/**`는 공용 브리프(`specs/001-common-foundation/brief.md`, Q-004)에서 이미 승인된 게이트이며, 이번 워크플로 수정은 기존 승인된 `e2e`/CI 증거를 위해 합성 모의 화면 단일 PNG(`.scratch/playwright-evidence/skel-01-confirmation.png`)만 업로드하고 트레이스·로그·비공개 URL·추가 접근 권한을 도입하지 않는다. 기타 게이트 파일(`.github/workflows/copilot-setup-steps.yml` 등)은 변경하지 않는다. `.gitignore`와 `app/vitest.config.ts`는 `.harness/config.yml`의 `human_gates` 대상이 아니므로 추가 휴먼 게이트는 없다.

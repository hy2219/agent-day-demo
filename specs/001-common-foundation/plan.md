# 구현 계획: 공통 실행 준비

## 요약

`just` 공통 실행 명령, 루트 변이 검사 도구(`scripts/mutation.mjs`), GitHub Actions 검사(`.github/workflows/ci.yml`), 루트 도구 의존성(`package.json`, `yarn.lock`)과 `.gitignore`를 구성한다. `app`이 아직 없는 동안은 이미 존재하는 검사(`quick-check`, `code-rules`, `test-scripts`, `mutation-changed`)를 실제로 실행하되, `app`·브라우저 대상은 조용히 건너뛰거나 부분 통과로 가장하지 않고 `app` 부재를 명확히 출력한다. 뒤 슬라이스의 대상이 추가되면 지정된 파일 경로로 위임하고, 구성이 불완전하거나 잘못되면 즉시 오류를 출력하고 실패로 종료한다.

## Codebase analysis

현재 `.harness/config.yml`에 공통 명령(`up`, `lint`, `quick-check`, `format`, `test`, `accept`, `mutation-changed`, `secrets`, `demo`, `test-one`)이 등록되어 있고, `scripts/agent-hooks/quick-check.sh`와 `.github/workflows/harness-guard.yml`만 존재한다. `justfile`, `.github/workflows/ci.yml`, 루트 `package.json`/`yarn.lock`, `scripts/mutation.mjs`는 아직 없다.

## Examples to mirror

| 새 파일 | 참고 파일 | 적용 방식 |
| --- | --- | --- |
| `justfile` | `.harness/reference/justfile` | `.harness/config.yml`의 모든 명령을 선언한다. `app/` 부재 시 부재를 명확히 알리고 기존 검사만 실행한다. `demo`는 화면 포트만 안내하며 시험용 서버 포트는 노출하지 않는다(Q-004). |
| `.github/workflows/ci.yml` | `.harness/reference/.github/workflows/ci.yml` | `static`, `unit`, `e2e`, `ci` 집계 작업 구조를 따른다. `static`은 `just install`, `just lint`, `just secrets`를 실행한다(레퍼런스 전용 `harness-check` 제외). `e2e`는 `app/playwright.config.ts`가 있을 때만 Chromium을 설치하고 항상 `just accept`와 `just down`을 실행한다. |
| `package.json`, `yarn.lock` | `.harness/reference/package.json` | 루트 변이 도구(`@stryker-mutator/core`, `@stryker-mutator/vitest-runner`, `vitest`)만 둔다. 앱 패키지는 뒤 슬라이스에서 자체 잠금 파일을 쓴다. |
| `.gitignore` | `.harness/code-rules.json`의 `generated_directories` | `node_modules`, `.next`, `dist`, `reports`, `test-results`, `playwright-report`, `app/.env` 등 생성물을 제외한다. |
| `scripts/mutation.mjs` | `.harness/reference/scripts/mutation.mjs` | 설정 읽기, 대상 선택, 변경 파일 Stryker 실행, 점수 판정을 구현한다. 변경된 앱 소스가 없으면 안전하게 통과하고, 알 수 없는 모드·누락된 `app/stryker.config.json`·임계치 미달은 실패한다. |
| `scripts/mutation.test.mjs` | `.harness/reference/scripts/mutation.test.mjs` | `node:test` 기반 단위 테스트로 `scripts/mutation.mjs`의 순수 상태·분류·판정·오류 처리를 검증한다. |
| `scripts/foundation.test.mjs` | `.harness/reference/scripts/mutation.test.mjs` (`node:test` 구조) | 임시 작업 공간에서 `justfile` 명령 선언, `app` 부재 보고, 뒤 슬라이스 대상 위임, 불완전한 설정 실패를 검증한다. |

### `app` 부재 보고 및 뒤 슬라이스 정확한 대상 경로

- **`app/` 부재(001 단계)**:
  - `just lint`: `app/` 부재를 명확히 출력하고 `node .harness/bin/code-rules.mjs`를 실행한다.
  - `just test`: `test-app`에서 `app/` 부재를 명확히 출력하고 `test-scripts`(`node --test 'scripts/*.test.mjs'`)를 실행한다.
  - `just accept`: `app/` 부재로 화면·브라우저 인수가 아직 보류됨을 명확히 출력(앱 인수 통과로 가장하지 않음)하고, 현재 존재하는 공통 검사(`just lint`, `just test-scripts`)를 실제로 실행해 실패 시 즉시 비정상 종료한다.
  - `just install`: 루트 `yarn install --frozen-lockfile --ignore-scripts`를 실행하고 `app/` 부재를 출력한다.
  - `just up` / `just down` / `just format`: `app/` 부재를 명확히 출력한다.
  - `just demo` / `just install-browsers`: 실행할 `app/` 또는 `app/playwright.config.ts`가 없음을 명확히 출력하고 실패로 종료한다.
- **앱 기반(`app/`)이 추가된 상태**:
  - 정확한 대상 파일: `app/package.json`, `app/yarn.lock`, `app/.env.example`, `app/mock-server.ts`, `app/vitest.config.ts`, `app/stryker.config.json`, `scripts/screen-acceptance.test.mjs`.
  - `app/`가 존재하고 `app/playwright.config.ts`가 아직 없으면 `just accept`는 `node --test scripts/screen-acceptance.test.mjs`를 실행하며, `scripts/screen-acceptance.test.mjs`가 없으면 건너뛰지 않고 구성 오류로 실패한다.
  - `app/`가 존재하는데 `app/package.json`이나 필수 스크립트(`lint`, `check-types`), `app/yarn.lock` 등이 누락·손상된 경우 해당 명령(`install`, `lint`, `format`, `test-app`, `test-one`, `accept`, `up`)은 오류를 출력하고 실패로 종료한다.
- **`003-browser-confirmation` 대상이 추가된 상태**:
  - 정확한 대상 파일: `app/playwright.config.ts`, `app/e2e/tests/smoke.spec.ts`.
  - `app/playwright.config.ts`가 존재하면 `just accept`는 `just up` 후 Playwright(`app/e2e/tests/smoke.spec.ts` 포함)를 실행하고, `just test-one app/e2e/...`는 해당 Playwright 파일을 실행한다. `app/playwright.config.ts`가 있는데 `app/package.json`이 없거나 실행에 실패하면 오류로 종료한다.

## 도메인 모델

업무 데이터, 애그리거트, 값 객체, 도메인 이벤트 없음.

## 인수 조건별 테스트 전략

| AC | 작업 ID·유형 | 검증 파일·참고 테스트 | 역할 및 예상 결과 |
| --- | --- | --- | --- |
| 1 | `T001` Guard | `scripts/foundation.test.mjs` (참고: `.harness/reference/scripts/mutation.test.mjs`, `.harness/reference/justfile`, `.harness/reference/.github/workflows/ci.yml`) | 설정·배선 전용(`justfile`, `.gitignore`, `.github/workflows/ci.yml`, `package.json`, `yarn.lock`) 추가 후 바로 통과. 등록된 명령 선언, 기존 검사 실행, `app` 부재 명확 보고(거짓 인수 통과 없음), CI/의존성 구성을 확인한다. |
| 1 | `T002` Red | `scripts/mutation.test.mjs` (참고: `.harness/reference/scripts/mutation.test.mjs`) | 제품 스크립트 `scripts/mutation.mjs`의 순수 설정 읽기(`off`/`changed`/`full`), 변경 대상 선택(테스트 지원 제외), 변경 소스 없음 통과, 점수 계산·임계치 통과 동작을 Red→Green으로 구현한다. |
| 2 | `T003` Guard | `scripts/foundation.test.mjs` (참고: `.harness/reference/scripts/mutation.test.mjs`, `.harness/reference/justfile`) | `app/`은 있으나 `app/package.json`·필수 스크립트·`scripts/screen-acceptance.test.mjs`·`app/playwright.config.ts` 구성이 불완전한 임시 작업 공간에서 `just` 명령이 건너뛰지 않고 구성 오류로 실패함을 검증한다. |
| 2 | `T004` Red | `scripts/mutation.test.mjs` (참고: `.harness/reference/scripts/mutation.test.mjs`) | `scripts/mutation.mjs`가 알 수 없는 모드, 실패한 Stryker 실행/누락된 `app/stryker.config.json`, 임계치 미달을 조용히 건너뛰지 않고 오류·실패로 종료함을 Red→Green으로 구현한다. |

## 외부 시스템과 mock

앱이 없으면 외부 데이터 호출이 없다. 실행 명령 테스트는 로컬 임시 작업 공간만 쓰고, 변이 검사 단위 테스트는 가짜 시스템 객체(`fakeSystem`)만 사용한다.

## UI와 문서

화면이나 업무 모델 없음(`Feature map: none`). stage 10에서 `Touches:`에 포함된 `docs/VERSIONS.md`에 공통 도구 선택을 기록한다.

## Human gates

CI 작업 흐름(`.github/workflows/ci.yml`), 루트 매니페스트와 잠금 파일(`package.json`, `yarn.lock`): Q-004 승인 범위에 포함. 대시보드·CSV 등 업무 기능은 범위 외.


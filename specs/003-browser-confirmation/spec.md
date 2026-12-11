# 기능 명세: 브라우저 자동 확인

Prerequisites: 001-common-foundation
Touches: .gitignore, .github/workflows/ci.yml, app/package.json, app/yarn.lock, app/playwright.config.ts, app/vitest.config.ts, app/e2e/tests/smoke.spec.ts, justfile, docs/FEATURE_MAP.md, docs/VERSIONS.md, docs/ARCHITECTURE.md
Feature map: SKEL-01
Human gates: .github/workflows/**, **/package.json, **/yarn.lock, **/playwright.config.ts

## 사용자 시나리오와 확인

관리자가 실제 로그인·실제 데이터 없이 로컬 루프백 환경에서 실행 중인 워킹 스켈레톤 확인 화면(`/`)을 브라우저(Chromium)로 자동 확인한다. 검사 결과로 화면과 시험용 서버(`127.0.0.1:3101`)가 실제로 연결되었고 허용되지 않은 경로가 차단되는지 확인할 수 있다.

- **AC-1** Given `just up`으로 루프백 시험용 서버(`127.0.0.1:3101`, 미전달)를 띄울 수 있고 전달되지 않은 로컬 루프백 테스트 포트에서 앱 서버를 실행할 수 있는 작업 공간, When 실제 로그인 없이 브라우저 자동 확인(`SKEL-01: 확인 화면에 시험용 응답 한 건이 표시된다`)을 실행하면, Then 브라우저가 `/`에 머무르며 제목 “시험용 연결 확인”과 시험용 응답 문구 “시험용 응답입니다.”를 표시하고 시험용 서버 주소나 내부 설정을 노출하지 않으며, 표본 비허용 앱 경로(`/other`, `/connection`) 요청은 `403`(`Cache-Control: no-store`)으로 거절되어 검사가 통과한다. 제목·응답 문구·비허용 경로 거절 중 하나라도 충족되지 않으면 해당 확인 단계가 실패하고 실패 지점을 보고한다.

## 요구사항 및 성공 기준

- GitHub CI와 Codespace에서 입력·실제 데이터·실제 로그인 없이 동일한 단일 여정 브라우저 검사를 실행한다.
- `@playwright/test`는 `app/package.json`과 `app/yarn.lock`에 직접 고정(pinned) 의존성으로 추가한다(Q-004 승인 범위).
- Playwright 설정(`app/playwright.config.ts`)은 전달되지 않은 로컬 루프백 테스트 포트에서 앱 서버를 직접 시작·종료하며, 시험용 서버(`just up`) 생명주기는 중복 실행이나 미관리 자식 프로세스가 남지 않도록 관리한다.
- UI 증거 스크린샷은 합성 성공 모의 화면(`/`)의 페이지 본문만 `.scratch/playwright-evidence/skel-01-confirmation.png` 단일 파일로 캡처하며, 비공개 접속 URL·브라우저 크롬·로그인 화면·자격 증명·트레이스·로그는 포함하지 않는다. GitHub PR 기본 이미지 첨부가 허용되지 않으므로 CI `e2e` 잡에서 참고 저장소(`.harness/reference/.github/workflows/ci.yml`)의 `actions/upload-artifact@v4` 관행으로 해당 단일 파일만 아티팩트로 업로드하며(`include-hidden-files: true`), 추가 권한은 요구하지 않는다.
- 브라우저 검사는 로컬 루프백에서 실행하며 Codespaces Private 외부 접근 경계의 독립 확인을 대체하지 않는다(Q-004).
- 운영 확인(Operator check): `.github/workflows/**` 변경은 공용 브리프(`specs/001-common-foundation/brief.md`, Q-004)에서 이미 승인된 범위이며, 아티팩트 업로드를 합성 모의 화면 단일 PNG 한 파일로만 제한해 트레이스·로그·비공개 URL·추가 접근 권한 없이 기존 승인된 `e2e`/CI 증거 기준을 유지한다.

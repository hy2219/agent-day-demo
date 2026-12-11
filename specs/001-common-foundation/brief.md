# 기능 설명서: 워킹 스켈레톤

## 한눈에 보기

요청자가 비공개 화면 하나를 열면 “시험용 연결 확인”과 “시험용 응답입니다.”가 보입니다. 입력은 없고 저장하거나 외부로 보내는 업무 정보도 없습니다. 연결에 실패하면 다시 열어 보라는 안내를 표시합니다. 요청자만 화면을 열 수 있고, 시험용 응답을 만드는 곳은 그 작업 공간 안에서만 열립니다. 지난 승인에서는 작업 틀만 설치했습니다. 이번 승인은 실제 대시보드가 아니라 아래 세 작업만 허용합니다.

Spec: specs/001-common-foundation/spec.md

Value: 요청자가 업무 기능을 쓰기 전에 화면과 시험용 응답이 제대로 이어지고 외부에 공개되지 않는지 확인한다.

## Slices

- specs/001-common-foundation: 공통 실행 준비
- specs/003-browser-confirmation: 브라우저 자동 확인

범위 제외: CSV 읽기·복사·변경, 배치 번호, KPI와 대시보드, 불량 기준·필터, 시정조치와 `action_items`, 업무 기록 저장, 실제 로그인, 이메일, 내보내기, 실제 서비스 배포, 구성요소 전시, 공개 또는 조직 공유. 저장소의 공개 설정은 그대로 유지한다. 새 초안 PR을 열고 푸시하지만 병합하지 않는다. 대시보드는 별도의 명세·계획·동의가 필요하다.

## Human gates touched

- `.github/workflows/**`
- `**/package.json`
- `**/yarn.lock`
- `**/tsconfig.json`
- `**/eslint.config.*`
- `**/next.config.*`
- `**/.env.example`
- `**/playwright.config.ts`
- 운영 확인: 화면 포트만 Codespaces Private. 시험용 서버는 루프백만 사용하고 전달하지 않는다. 입증하지 못하면 중단한다.

## Choices

- none

Consent: "a. 위 범위의 워킹 스켈레톤 구현·초안 PR·커밋·푸시를 승인합니다"
Operator check: Q-004가 명시된 구현·커밋·푸시 범위를 승인했다. 화면은 본인만 접근하며 가짜 서버는 전달하지 않는다.

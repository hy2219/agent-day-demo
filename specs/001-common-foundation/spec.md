# 기능 명세: 공통 실행 준비

Prerequisites: none
Touches: justfile, .gitignore, .github/workflows/ci.yml, package.json, yarn.lock, scripts/mutation.mjs, scripts/mutation.test.mjs, scripts/foundation.test.mjs, docs/VERSIONS.md
Feature map: none
Human gates: .github/workflows/**, **/package.json, **/yarn.lock

## 사용자 시나리오와 확인

관리자가 같은 실행 명령으로 Codespace와 GitHub에서 검사를 실행한다. 아직 없는 화면이나 브라우저 검사 때문에 다른 검사가 막히지 않는다.

- **AC-1** Given 앱이 없는 깨끗한 작업 공간, When 관리자가 공통 실행 명령과 빠른 검사·테스트·변이 검사를 실행하면, Then `.harness/config.yml`에 등록된 실행 명령을 사용할 수 있고 이미 존재하는 검사는 실제로 실행되며, `app`이 없는 대상은 앱·브라우저 인수가 통과한 것처럼 처리하지 않고 `app` 부재를 명확히 알린다.
- **AC-2** Given 실행 대상(`app` 또는 브라우저 검사)이 추가되었지만 설정이 불완전하거나 변이 검사 설정이 잘못된 작업 공간, When 실행·검사 명령을 호출하면, Then 건너뛰거나 성공으로 처리하지 않고 구성 오류를 알려 주며 실패로 종료한다.

## 요구사항 및 성공 기준

`.harness/config.yml`에 등록된 모든 실행 명령을 제공한다. GitHub 검사는 새 작업 공간에서 실행하며 오류를 성공으로 처리하지 않는다. Q-004 승인 범위 중 공통 실행 준비만 해당한다.

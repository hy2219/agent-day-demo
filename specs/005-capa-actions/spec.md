# Feature Specification: 시정조치 등록·수정

**Feature Branch**: `feat/quality-capa-dashboard`

**Created**: 2026-12-11

**Input**: [요청 원문](../004-quality-capa-dashboard/request.md), [인터뷰 기록](../../docs/DOMAIN.md)

Prerequisites: 004-quality-capa-dashboard
Touches: app/src/app/dashboard/**, app/src/app/api/batches/**, app/src/app/api/action-items/**, app/src/features/quality/**, app/src/lib/**, app/src/types/**, app/src/testing/**, app/mock-server.ts, ui/src/components/form/**, ui/src/components/table/**, app/e2e/tests/capa-actions.spec.ts, docs/ARCHITECTURE.md, docs/DOMAIN.md, docs/GLOSSARY.md, docs/FEATURE_MAP.md
Feature map: CAPA-01
Human gates: none

## User Scenarios & Testing

### User Story 1 - 위험 배치에 조치를 기록하고 진행을 확인한다 (Priority: P1)

생산 품질 담당자는 배치 행에서 시정조치 한 건을 등록하고 같은 자리에서 진행 상태를 확인합니다.

**Why this priority**: 어떤 위험 배치에 누가 어떤 조치를 하고 있는지 바로 알 수 있습니다.

**Independent Test**: 대시보드의 위험 배치 행을 열어 담당자와 조치 내용을 저장하고, 다시 열어 상태를 진행으로 바꾼 뒤 새로고침하고 같은 배지를 확인합니다.

### 인수 조건 (Acceptance criteria)

- **AC-1** Given 위험 배치에 아직 조치가 없을 때, When 소유자가 “클릭하여 시정조치 등록” 안내가 있는 표에서 행을 클릭하거나 키보드로 활성화해 담당자와 조치 내용을 저장하면, Then 오른쪽 패널이 닫히고 목록에 “열림” 배지가 바로 보입니다. 행 안에는 별도 버튼이 없습니다.
- **AC-2** Given 배치에 이미 조치가 있을 때, When 소유자가 해당 행을 다시 열어 내용을 바꾸거나 “열림 → 진행 → 완료” 순서로 상태를 바꾸면, Then 같은 조치가 수정되고 저장 후 새 배지가 바로 보입니다. 기준 변경으로 위험에서 벗어나도 전체 목록에서 기존 조치를 열고 수정할 수 있습니다.
- **AC-3** Given 조치가 저장되어 있을 때, When 같은 Codespace에서 시험용 서버를 재시작한 뒤 목록과 행을 다시 열면, Then 마지막 저장 상태와 담당자, 조치 내용이 복원됩니다.
- **AC-4** Given 조치가 없는 비위험 배치이거나 없는 배치 번호일 때, When 새 조치를 열거나 등록하려 하면, Then 비위험 행에는 새 조치 진입이 없고 요청도 거절됩니다. 더는 이용할 수 없는 배치에 대해 패널에는 “이 배치에는 새 시정조치를 등록할 수 없습니다.”가 보이고 기록이 생기지 않습니다.
- **AC-5** Given 패널에서 필수 칸을 비웠거나 상태를 건너뛰거나 되돌리는 요청이 들어올 때, When 저장하려 하면, Then 저장하지 않고 패널을 유지하며 필수 칸에는 “필수 입력입니다.”, 잘못된 이동에는 “상태는 열림 → 진행 → 완료 순서로만 바꿀 수 있습니다.”를 안내합니다.
- **AC-6** Given 시험용 저장 공간에 문제가 있거나 다른 탭이 먼저 등록·수정했을 때, When 소유자가 저장하면, Then 목록에 성공을 표시하거나 이전 기록을 덮어쓰지 않고 패널의 입력을 보존합니다. 일시적 오류는 다시 저장할 수 있고, 다른 탭이 먼저 저장했다면 최신 기록을 확인한 뒤 다시 저장할지 선택합니다.
- **AC-7** Given 목록과 저장 요청은 비공개 화면에 연결되어 있을 때, When 소유자 이외의 사용자가 외부에서 조치를 조회하거나 쓰려고 하면, Then 기록이 공개되거나 변경되지 않습니다.

### Edge Cases

- 완료 상태는 유지하면서 담당자와 내용은 수정할 수 있습니다. 필터로 위험 배치만 보는 동안 위험에서 벗어난 행은 숨겨지고, 전체 목록에서는 다시 접근할 수 있습니다.
- 패널을 저장하지 않고 닫아도 목록의 저장 상태는 그대로입니다.

## Requirements

### Functional Requirements

- **FR-001**: 신규 등록 가능 여부에 목록의 경고 기준을 사용하고, `action_items`에서 배치당 한 건의 유일성을 지킵니다.
- **FR-002**: 담당자와 조치 내용은 직접 입력하고 공백뿐인 값은 거절합니다. 신규 상태는 “열림”, 그다음 상태는 순서대로 “진행”, “완료”입니다.
- **FR-003**: 배치 번호·담당자·조치 내용·상태는 동일 Codespace의 서버 재시작 후에도 유지되고 다른 시스템으로 보내지지 않습니다.

### Key Entities

- **시정조치**: 배치 번호로 식별되는 한 건의 기록. 신규 등록과 상태 변경 규칙을 지킵니다.
- **배치**: 시정조치가 배치 번호로 참조하는 읽기 전용 생산 기록.

## Success Criteria

### Measurable Outcomes

- **SC-001**: 등록·수정 각각에서 한 번의 성공 저장으로 패널이 닫히고 즉시 해당 배치의 배지를 확인할 수 있습니다.
- **SC-002**: 동일 배치에 중복 조치가 생기지 않고, 재시작 후 마지막으로 확인된 저장 결과가 그대로 보입니다.

## Assumptions

- 삭제, 삭제된 Codespace의 복구, 회사 계정 로그인, 이메일 자동 발송, 엑셀 다운로드는 범위 밖입니다.

## Clarifications

### Session 2026-12-10

- [업무 지도](../../docs/DOMAIN.md)의 Q-001·002: “직접 입력하게 해 줘”; `action_count=a`, `status_transitions=a`, `existing_actions=a`, `action_storage=a`, `access=a`.

### Session 2026-12-11

- [Q-006](../../docs/OPEN_QUESTIONS.md#q-006): “3a. 입력을 보존하고 최신 기록을 확인한 뒤 다시 저장 여부 선택 (추천)”.

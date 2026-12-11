# Feature Specification: 생산 품질 조회

**Feature Branch**: `feat/quality-capa-dashboard`

**Created**: 2026-12-11

**Input**: [요청 원문](request.md), [인터뷰 기록](../../docs/DOMAIN.md), [원본 CSV](../../data/manufacturing_defect_dataset.csv)

Prerequisites: none
Touches: app/src/app/dashboard/**, app/src/app/provider.tsx, app/src/app/layout.tsx, app/src/app/api/batches/**, app/src/app/api/summary/**, app/src/config/paths.ts, app/src/features/quality/**, app/src/lib/**, app/src/types/**, app/src/testing/**, app/mock-server.ts, app/package.json, yarn.lock, app/eslint.config.mjs, app/e2e/tests/quality-dashboard.spec.ts, ui/src/components/table/**, docs/ARCHITECTURE.md, docs/DOMAIN.md, docs/GLOSSARY.md, docs/FEATURE_MAP.md, docs/VERSIONS.md
Feature map: QUALITY-01
Human gates: **/package.json, **/yarn.lock, **/eslint.config.*

## User Scenarios & Testing

### User Story 1 - 품질을 살펴보고 위험 배치를 찾는다 (Priority: P1)

생산 품질 담당자는 비공개 대시보드에서 배치 전체의 품질을 살펴보고 위험 배치만 모아 봅니다.

**Why this priority**: 어떤 배치부터 확인해야 할지 한 화면에서 판단할 수 있습니다.

**Independent Test**: 비공개 화면의 `/dashboard`에서 네 요약 카드와 첫 20개 배치를 확인하고, 위험 배치만 표시한 뒤 기준을 바꿔 결과가 달라지는지 확인합니다.

### 인수 조건 (Acceptance criteria)

- **AC-1** Given 원본 CSV에 배치 3,240개가 있고 경고 기준이 4.5일 때, When 소유자가 대시보드를 열면, Then 전체 배치 수 3,240, 평균 불량률 2.75%, 위험 배치 수 376, 평균 다운타임 비율 2.50%가 카드 한 줄에 보이고 첫 쪽에 `BATCH-0001`부터 `BATCH-0020`까지 보입니다.
- **AC-2** Given 목록에 경고 기준 이하거나 초과한 배치가 있을 때, When 소유자가 다음 쪽으로 이동하거나 “위험 배치만”을 켜면, Then 한 쪽에 최대 20개가 원본 순서로 보이고, 필터를 바꾸면 첫 쪽으로 돌아가며, 위험 배치만 빨간색과 “위험” 표시로 구분됩니다. 기준과 같은 값은 위험이 아니며, 반올림 전 값으로 판정합니다. 불량률은 소수 둘째 자리까지 표시하되 실제 값이 기준과 다른데 같게 보이는 경우에만 차이가 보일 만큼 자릿수를 늘립니다.
- **AC-3** Given 경고 기준이 기본값이거나 저장된 값일 때, When 소유자가 0~100 범위의 유효한 기준을 저장하고 같은 브라우저에서 새로고침하면, Then 위험 배치 수와 목록에 새 기준이 적용되고 그 값이 복원됩니다. 잘못된 값을 제출하면 기존 값과 결과를 유지하고 “0~100 사이의 숫자를 입력해 주세요.”를 표시합니다.
- **AC-4** Given 위험 배치가 없는 기준이 저장되어 있을 때, When “위험 배치만”을 켜면, Then “현재 기준에 해당하는 위험 배치가 없습니다.”가 보이고 필터를 끄면 전체 목록으로 돌아갑니다.
- **AC-5** Given 요약이나 목록을 불러올 수 없을 때, When 소유자가 대시보드를 열거나 다른 쪽으로 이동하면, Then 숫자 0이나 빈 목록으로 실패를 숨기지 않고 “배치 품질 정보를 불러오지 못했습니다.”와 “다시 시도”를 표시합니다. 다시 시도할 때 현재 필터와 쪽을 유지합니다.
- **AC-6** Given 대시보드와 읽기 요청이 비공개 화면에 연결되어 있을 때, When 소유자 이외의 사용자가 외부에서 화면 또는 읽기 요청을 열거나 허용 목록 밖의 요청을 보내면, Then 배치와 요약은 공개되지 않습니다.

### Edge Cases

- 반올림 경계의 사례: `BATCH-0291`의 불량률은 약 4.503809%이며, 기준 4.5에서 `4.504%`로 표시합니다.
- 기준 변경이나 필터 전환은 목록을 첫 쪽으로 돌리며, 요약의 나머지 세 카드는 전체 자료를 기준으로 유지됩니다.

## Requirements

### Functional Requirements

- **FR-001**: 원본의 첫 데이터 행부터 `BATCH-0001`~`BATCH-3240`을 부여하고 `GET /api/batches` 및 `GET /api/summary`로 시험용 목록과 요약을 제공합니다.
- **FR-002**: 전체 배치의 원본 불량률과 다운타임 비율에서 각각 산술평균을 계산하고 카드의 평균을 `%`로 표시합니다.
- **FR-003**: 기본 경고 기준은 4.5%입니다. 변경 값은 해당 브라우저에만 저장하며, 하나의 경고 기준으로 강조·필터·위험 배치 수를 결정합니다.
- **FR-004**: 비공개 화면과 시험용 요청은 소유자의 Codespace 안에서만 이용합니다. `/`의 연결 확인 화면은 유지합니다.

### Key Entities

- **배치**: 원본 데이터 행 하나에 해당하는 번호, 불량률과 다운타임 비율.
- **경고 기준**: 위험 여부의 비교 기준이 되는 불량률 값. 배치 원본은 수정하지 않습니다.

## Success Criteria

### Measurable Outcomes

- **SC-001**: 전체 목록의 첫 번호와 끝 번호가 원본 행 순서에 맞고, 162쪽에 20개씩 보입니다.
- **SC-002**: 기본 경고 기준에서 위험 배치만 모아 보면 총 376개이며, 위험 배치 수 카드와 일치합니다.

## Assumptions

- 불량률과 다운타임 비율은 원본 열이 제공하는 백분율 숫자를 사용합니다. 회사 계정 로그인, 이메일 자동 발송, 엑셀 다운로드는 제외합니다.

## Clarifications

### Session 2026-12-10

- [업무 지도](../../docs/DOMAIN.md)의 Q-001·002: “기본 4.5로 하되, 설정에서 쉽게 바꿀 수 있게 해 줘”; `threshold_storage=a`, `access=a`.

### Session 2026-12-11

- [Q-005](../../docs/OPEN_QUESTIONS.md#q-005): “평균 다운타임 비율 (추천: 비율임을 명확히 표시)”. 카드에 이 제목과 `%`를 표시합니다.
- [Q-006](../../docs/OPEN_QUESTIONS.md#q-006): 기준과 같은 숫자로 보일 때에만 자릿수를 늘리고, 읽기 실패 시 현재 필터와 쪽을 유지해 다시 시도합니다.

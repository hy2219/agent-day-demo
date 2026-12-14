---
description: "공급사 품질·납기 스코어카드 구현 작업"
---

# 작업: 공급사 품질·납기 스코어카드

**입력**: [명세](spec.md), [계획](plan.md), [설계 결정](research.md), [데이터 구조](data-model.md), [화면·연결 약속](contracts/interfaces.md), [확인 절차](quickstart.md)

## 1. 준비

- [X] T001 `docs/OPEN_QUESTIONS.md`에 구현 계획 승인 원문을 날짜와 함께 기록한다. 승인 후에만 구현을 시작하고, `scripts/demo.sh`와 `compose.yaml`의 기존 서비스 및 3,240행 적재 상태를 확인한다.

## 2. 공통 기반

- [X] T002 `app/src/lib/mes.ts`의 기존 배치 번호 형식 검증을 품질 연결에 의존하지 않는 공용 배치 번호 도우미로 옮긴다(`app/src/lib/batch-id.ts`). 기존 MES와 `app/src/app/api/capa/[batchId]/route.ts`의 동작은 유지한다. [데이터 구조](data-model.md)의 `quality_batches.row_number`와 `ScorecardItem.batchId`를 적용한다.

## 3. 사용자 이야기 1 — 공급사 품질·납기 확인 (P1)

**독립 확인**: 첫 페이지에서 네 가지 강조 결과와 원본 수치를 확인하고 다음 페이지로 이동한다.

- [X] T003 [P] [US1] `app/src/lib/supplier-scorecard.ts`에 번호 순서로 페이지 단위 조회와 합계 반환을 구현한다. [데이터 구조](data-model.md)의 `quality_batches.row_number`, `quality_batches.supplier_quality`, `quality_batches.delivery_delay`, `ScorecardItem.batchId`, `ScorecardItem.supplierQuality`, `ScorecardItem.deliveryDelay`, `ScorecardItem.lowQuality`, `ScorecardItem.longDelay`를 적용한다.
- [X] T004 [P] [US1] `app/src/app/page.tsx`에 기존 디자인의 스코어카드 링크를 추가한다.
- [X] T005 [US1] `app/src/app/supplier-scorecard/page.tsx`에 두 원본 수치, 이유별 강조, 페이지 이동, 대시보드로 돌아가기, 빈 목록과 조회 오류를 표시한다. 390px에서도 각 값을 확인할 수 있게 기존 `ui/` 부품과 토큰을 쓴다.

## 4. 사용자 이야기 2 — 항목에 공급사 개선 요청 남기기 (P2)

**독립 확인**: 강조된 배치와 강조되지 않은 배치에 각각 저장하고, 한 건을 수정한 뒤 배치당 한 건만 남는지 확인한다.

- [X] T006 [US2] `db/init/003-supplier-improvement-requests.sql`에 여러 번 적용해도 기존 기록을 유지하는 저장 공간을 만들고 챗봇 권한을 변경하지 않는다. [데이터 구조](data-model.md)의 `supplier.improvement_requests.row_number`와 `supplier.improvement_requests.request_text`를 적용한다.
- [X] T007 [P] [US2] `scripts/demo.sh`에서 서비스가 준비되면 위 SQL을 기존 DB에도 적용하고 실패 시 중단한다. 저장 공간을 지우지 않는다.
- [X] T008 [P] [US2] `app/src/app/api/supplier-improvement-requests/[batchId]/route.ts`와 `app/src/lib/supplier-scorecard.ts`에 유효한 배치의 요청 조회·저장, 한 건 갱신, 입력 및 DB 오류 처리를 구현한다. [데이터 구조](data-model.md)의 `supplier.improvement_requests.row_number`와 `supplier.improvement_requests.request_text`를 적용한다.
- [X] T009 [P] [US2] `app/src/app/supplier-scorecard/improvement-request-editor.tsx`에 열 때 저장본을 불러오고, 실패 시 입력을 유지하는 기존 디자인의 요청 양식을 구현한다. [데이터 구조](data-model.md)의 `supplier.improvement_requests.request_text`를 적용한다.
- [X] T010 [US2] `app/src/app/supplier-scorecard/page.tsx`에서 강조 여부와 관계없이 모든 배치에 요청 양식을 연결한다.

## 5. 확인과 인계

- [X] T011 `specs/002-supplier-scorecard/quickstart.md`의 새 흐름 및 기존 기능, 두 화면 폭, 기존 DB 보존과 쓰기 권한 분리, 빌드·타입·린트를 확인한다.
- [X] T012 `docs/FEATURE_MAP.md`와 `docs/ARCHITECTURE.md`를 실제 동작에 맞추고, `specs/002-supplier-scorecard/tasks.md`에 완료 상태를 기록한다. 브랜치를 올리고 PR을 열어 검토를 요청한 뒤 `.scratch/handback.md`에 결과를 남긴다.

## 순서와 병행

- 승인·준비(T001) → 공통 배치 번호(T002) → 목록(US1) → 요청 연결(US2) → 확인과 인계(T011–T012).
- US1: T003 조회와 T004 링크를 병행하고 T005에서 연결한다.
- US2: T006 저장 공간 후 T007 데모 실행, T008 저장 연결, T009 양식은 서로 다른 파일에서 병행 가능하다. T010은 T005와 T007–T009 이후에 진행한다.
- 첫 동작 확인은 US1만으로 가능하다. 승인한 시제품 인계에는 US1과 US2가 모두 필요하다. 별도 테스트 모음은 추가하지 않는다.

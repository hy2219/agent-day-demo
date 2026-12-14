---
description: "생산 품질 대시보드 구현 작업"
---

# 작업 목록: 생산 품질 대시보드

**입력**: [명세](spec.md), [계획](plan.md), [설계 결정](research.md), [자료 구조](data-model.md), [연결 약속](contracts/interfaces.md), [확인 절차](quickstart.md)

`[P]`는 선행 작업이 끝난 뒤 다른 파일에서 병행 가능한 작업, `[USn]`은 명세의 사용자 시나리오다. 승인 후 실행하며 별도 테스트 모음은 추가하지 않는다.

## 1단계: 준비

- [ ] T001 Q-002 승인 이후 `app/package.json`, `ui/package.json`, `yarn.lock`에 필요한 Copilot SDK와 JSON Render 의존성을 설치하고 버전을 고정한다.
- [ ] T002 [P] `app/.env.example`, `app/src/config/env.ts`, `app/next.config.mjs`에 읽기용 연결과 챗봇 모델을 설정하고 기존 Codespace 토큰만 서버에서 사용한다.

## 2단계: 공통 기반

- [ ] T003 [P] `db/init/001-schema.sql`, `db/init/002-load.sql`에 `data/manufacturing_defect_dataset.csv`의 `COPY`와 원본 테이블을 정의한다. [자료 구조](data-model.md)의 `quality_batches.row_number`, `quality_batches.production_volume`, `quality_batches.production_cost`, `quality_batches.supplier_quality`, `quality_batches.delivery_delay`, `quality_batches.defect_rate`, `quality_batches.quality_score`, `quality_batches.maintenance_hours`, `quality_batches.downtime_percentage`, `quality_batches.inventory_turnover`, `quality_batches.stockout_rate`, `quality_batches.worker_productivity`, `quality_batches.safety_incidents`, `quality_batches.energy_consumption`, `quality_batches.energy_efficiency`, `quality_batches.additive_process_time`, `quality_batches.additive_material_cost`, `quality_batches.defect_status`를 적용한다.
- [ ] T004 [P] `scripts/generate-mes-mock.mjs`로 원본에서 [자료 구조](data-model.md)의 화면용 배치 `batchId`, `defectRate`, `qualityScore`, `defectStatus`와 요약을 생성한다. 결과를 `mocks/api/__files/`, 연결을 `mocks/api/mappings/`에 둔다.
- [ ] T005 `app/src/lib/mes.ts`에 세 MES 연결의 응답 검증, 조회 실패 처리, 배치 번호 형식을 구현한다.

## 3단계: US1 — 품질 현황 파악 (P1)

**확인**: 원본과 전체·위험 건수 및 평균 두 개가 일치하며 연결 실패가 0건으로 표시되지 않는다.

- [ ] T006 [US1] `app/src/app/page.tsx`, `app/src/app/quality-summary.tsx`에 `ui/` 카드로 요약과 조회 오류를 표시한다.

## 4단계: US2 — 위험 배치 찾기 (P1)

**확인**: 전체 3,240건을 원본 순서로 보며, 위험 보기에는 2,723건만 있고 요약값은 변하지 않는다.

- [ ] T007 [P] [US2] `app/src/app/batch-list.tsx`에 디자인 부품으로 배치 목록, 전체/위험 보기, 한국어 빈 상태, 20건 단위 페이지 이동을 구현한다.
- [ ] T008 [US2] `app/src/app/page.tsx`에서 목록의 보기 조건과 페이지를 읽어 MES 목록을 연결한다. 보기 변경은 첫 페이지로 보내고, 조회 실패와 빈 목록은 구분한다.

## 5단계: US3 — 시정조치 등록과 수정 (P2)

**확인**: 한 위험 배치에 조치를 저장하고 수정한 뒤 다시 열면 바뀐 내용만 남고 다른 배치에는 반영되지 않는다.

- [ ] T009 [US3] `db/init/001-schema.sql`, `app/src/lib/capa.ts`에서 [자료 구조](data-model.md)의 `capa.corrective_actions.row_number`, `capa.corrective_actions.problem`, `capa.corrective_actions.cause`, `capa.corrective_actions.action`으로 한 건의 등록·갱신을 구현한다.
- [ ] T010 [US3] `app/src/app/api/capa/[batchId]/route.ts`에서 배치 존재·위험 여부 및 입력을 검증하고 `GET`과 `PUT`을 제공한다.
- [ ] T011 [P] [US3] `app/src/app/capa-editor.tsx`에 기존 값을 읽어오는 양식, 저장 결과와 오류 안내를 구현한다.
- [ ] T012 [US3] `app/src/app/batch-list.tsx`에서 위험 배치에만 조치 양식을 연결한다.

## 6단계: US4 — 데이터 질문 (P3)

**확인**: 위험 건수 답변이 DB와 일치하고 위험 배치 표의 다음 페이지가 열린다. 지원 밖 질문에는 안내가 나오고 읽기 계정은 기록을 바꾸지 못한다.

- [ ] T013 [US4] `db/init/000-readonly-role.sql`, `db/init/001-schema.sql`에서 역할·권한과 품질 뷰를 만든다. [자료 구조](data-model.md)의 챗봇 읽기 범위와 시정조치 격리를 적용한다.
- [ ] T014 [P] [US4] `ui/src/components/generative-catalog/index.ts`, `ui/src/components/generative-view/index.tsx`에 승인된 화면 블록과 표 페이지 이동을 구현한다.
- [ ] T015 [P] [US4] `app/src/lib/ui-notes.ts`에 `docs/DOMAIN.md`의 확인된 의미와 단위를 반영한다. `app/src/lib/chat-question.ts`에서 승인된 품질 질문과 이전 조건만 표준화하고 범위 밖 질문을 거른다.
- [ ] T016 [US4] `app/src/lib/readonly-db.ts`, `app/src/lib/saved-queries.ts`에 허용된 품질 질의, 읽기 전용 처리, 결과 참조, 페이지용 ID를 구현한다.
- [ ] T017 [US4] `app/src/lib/generate-ui.ts`, `app/src/app/api/chat/route.ts`, `app/src/app/api/rows/route.ts`에서 Copilot 화면 명세를 검증해 작업 공간에서 읽은 결과를 채우고, 기존 Codespace 토큰과 허용된 도구만 연결한다.
- [ ] T018 [US4] `ui/src/components/chat-widget/index.tsx`, `app/src/app/layout.tsx`에 오른쪽 아래 버튼, 패널, 질문 이력과 상태 표시를 연결한다.

## 7단계: 전체 확인과 전달

- [ ] T019 `compose.yaml`, `scripts/demo.sh`로 두 연습 서비스를 띄우고 `.devcontainer/devcontainer.json`의 첫 포트에서 앱이 응답하는지 확인한다.
- [ ] T020 `specs/001-production-quality/quickstart.md`에 따라 원본 3,240행과 수치, 읽기 권한, 네 기능, 좁은 화면, 빌드·타입·린트를 확인하고 실패를 고친다.
- [ ] T021 `docs/FEATURE_MAP.md`, `docs/ARCHITECTURE.md`에 실제 결과를 반영하고, 커밋·푸시 후 PR을 열고 `.scratch/handback.md`에 결과를 남긴다. 기본 브랜치에는 합치지 않는다.

## 의존성과 실행 순서

- 승인 → 준비 → 공통 기반. T003(저장)과 T004(MES)는 병행 가능하며 T005는 T004를 따른다.
- 공통 기반 뒤 US1·US2는 화면 부품(T006의 요약, T007의 목록)을 나눠 진행할 수 있다. 공유 `page.tsx` 연결은 US1 뒤에 한다.
- US3의 저장·양식은 US1과 독립이고, 목록 연결 T012는 US2가 필요하다. T010의 API 작업과 T011의 양식은 연결 약속을 기준으로 나눌 수 있다.
- US4는 원본 적재 뒤에 시작할 수 있다. T013의 DB 권한, T014의 UI 블록, T015의 질문 범위 작업은 서로 다른 파일에서 병행한다. T016·T017 뒤에 T018을 연결한다.
- 요약(US1)을 먼저 열어서 수치를 확인한 뒤, 위험 목록 → 조치 → 챗봇까지 승인한 범위를 한 번에 완성한다. 최종 확인은 네 기능이 모두 연결된 뒤 한다.

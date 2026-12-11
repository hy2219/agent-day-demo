# 업무 지도

생산 품질 조회 대시보드의 업무 규칙은 [원 요청](../specs/004-quality-capa-dashboard/request.md)과 인터뷰(Q-001·002, [Q-005](OPEN_QUESTIONS.md#q-005), [Q-006](OPEN_QUESTIONS.md#q-006))를 따른다.

## 제품에 반영된 업무 규칙

| 업무 영역 | 규칙과 코드 근거 | 원 요청·인터뷰 근거 |
| --- | --- | --- |
| 생산 품질 조회 | `data/manufacturing_defect_dataset.csv`(3,240행)를 읽기 전용으로 불러와 원본 행 순서로 `BATCH-0001`~`BATCH-3240`을 부여하고 `GET /api/batches`(한 쪽 20건, 총 162쪽)와 `GET /api/summary`를 제공한다. `/dashboard` 상단에 전체 배치 수(3,240), 평균 불량률(2.75%), 위험 배치 수(기본 기준 376), 평균 다운타임 비율(2.50%) 카드 4장을 한 줄에 표시한다(`app/src/features/quality/domain/quality-rules.ts`, `app/src/testing/mocks/csv-batches.ts`, `app/src/app/dashboard/_components/quality-dashboard.tsx`). 기존 `/` 연결 확인 화면은 유지한다. | 원 요청: “GET /api/batches, GET /api/summary”, “전체 배치 수, 평균 불량률, 위험 배치 수, 평균 다운타임”; Q-005 (2026-12-11): “평균 다운타임 비율 (추천: 비율임을 명확히 표시)” |
| 위험 판정과 조건부 소수 자릿수 | 반올림 전 원본 불량률이 경고 기준을 엄격히 초과(`defectRate > threshold`)할 때만 위험 배치로 판정하며, 기준과 같은 값은 위험이 아니다(`isRiskBatch`). 위험 행만 강조(`bg-destructive/10`)와 “위험” 배지로 구분하고 “위험 배치만” 필터와 위험 배치 수 집계에 같은 기준을 적용한다. 불량률은 기본 소수 둘째 자리(`toFixed(2)`)에 `%`를 붙이며, 실제 값이 기준과 다른데 반올림 결과가 기준과 같게 보일 때만 차이가 드러날 때까지 자릿수를 늘린다(`formatDefectRate`, 예: 기준 4.5에서 `BATCH-0291` → `4.504%`). | 원 요청 “4.5 초과”; Q-001 “기본 4.5로 하되, 설정에서 쉽게 바꿀 수 있게 해 줘”; Q-006 (2026-12-11) 조건부 소수 자릿수 규칙 |
| 경고 기준 저장 | 기본값은 `4.5`, 유효 범위는 `0~100` 소수다(`parseWarningThreshold`). 잘못된 입력은 기존 기준과 결과를 유지한 채 “0~100 사이의 숫자를 입력해 주세요.”를 표시한다. 유효 값은 브라우저별 `localStorage` 키 `quality-dashboard.warning-threshold`에 저장해 새로고침·SSR 하이드레이션 후에도 복원하며(`useWarningThreshold`), 필터 전환이나 기준 변경 시 목록을 1쪽으로 되돌린다. | Q-002 `threshold_storage=a` |
| 실패 처리와 재시도 | 요약이나 목록을 불러오지 못하면 `0`이나 빈 목록으로 숨기지 않고 “배치 품질 정보를 불러오지 못했습니다.”와 “다시 시도”를 표시한다. 재시도 시 현재 필터(`riskOnly`), 쪽(`page`), 경고 기준을 유지해 실패한 읽기만 다시 요청한다. | Q-006 (2026-12-11) 읽기 실패 재시도 규칙 |
| 비공개 접근 경계 | `/`·`/dashboard`와 동일 출처 `/api/batches`·`/api/summary`는 Codespaces Private 포트 `3000`으로 소유자만 이용한다. 앱 서버 Route Handler가 쿼리를 검증해 미전달 루프백 시험용 서버(`127.0.0.1:3101`)로 전달하며, 허용 목록 외 요청은 시험용 서버가 `403`으로 거부한다. | Q-002 `access=a`, Q-004 |

## 현재 앱에 없는 영역과 제외 범위

- **현재 앱 범위 밖**: 시정조치(CAPA) 등록·수정 화면, 담당자·상태(열림 → 진행 → 완료) 관리, `action_items` 서버 저장은 현재 앱에 존재하지 않는다. 원 요청과 인터뷰(Q-001·002 `action_count=a`, `status_transitions=a`, `existing_actions=a`, `action_storage=a`)에서 확인된 시정조치 요구사항은 원 요청 기록으로만 보존한다.
- **요청 제외 항목**: 회사 계정 로그인, 이메일 자동 발송, 엑셀 다운로드는 제외한다(원 요청).

원본 위치는 `data/manufacturing_defect_dataset.csv`다(읽기 전용). 이후 업무 변경의 근거는 새 요청에 담긴 설명과 명시된 자료로 한정한다.

# 자료 구조

| 대상 | 저장 위치와 값 | 관계와 검증 |
|---|---|---|
| 원본 품질 (`quality_batches`) | Postgres. `row_number` 자동 증가 정수와 아래 CSV 원본 17열. | `row_number`가 기본 키, 원본 열은 모두 `NOT NULL`, `defect_status`는 `0` 또는 `1`. `COPY`는 원본 열을 헤더 순서대로 명시하고 번호는 별도로 채운다. |
| 화면용 배치 | WireMock 응답의 `batchId`, `defectRate`, `qualityScore`, `defectStatus` | CSV 첫 데이터 행은 `PQ-0001`; 이후 같은 순서로 번호 부여. 원본 열이나 숫자는 새로 해석하지 않는다. |
| 시정조치 (`capa.corrective_actions`) | Postgres. `row_number`, `problem`, `cause`, `action` | `row_number`는 기본 키이며 원본 배치를 참조한다. 세 텍스트 항목은 공백만으로 저장하지 않는다. 위험 배치에만 저장한다. 최초 저장 후 같은 기록의 내용만 수정한다. |
| 챗봇 읽기 범위 | 확인된 배치 번호, 불량률, 품질점수, 위험값의 읽기 뷰 | `app_readonly`는 공개한 뷰만 읽고 원본의 나머지 열이나 `capa`에는 접근하지 못한다. 목록은 고유한 배치 번호로 순서를 확정한다. |
| 챗봇 표 요청 | 앱 서버에 짧은 해시 ID로 조회를 임시 보관 | 브라우저는 ID와 페이지를 보내며, ID가 만료되면 다시 질문한다. |

`quality_batches`의 원본 열:

- 정수: `production_volume`, `delivery_delay`, `maintenance_hours`, `safety_incidents`, `defect_status`.
- `numeric`: `production_cost`, `supplier_quality`, `defect_rate`, `quality_score`, `downtime_percentage`, `inventory_turnover`, `stockout_rate`, `worker_productivity`, `energy_consumption`, `energy_efficiency`, `additive_process_time`, `additive_material_cost`.

요약은 전체 자료에 대해 `count`, 위험만 `count`, `DefectRate`와 `QualityScore` 각각의 `avg`를 계산한다. 소수 둘째 자리 반올림은 표시할 때만 적용한다. 위험 보기의 선택은 목록에만 적용한다.

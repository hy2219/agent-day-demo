# 화면과 연결 약속

아래는 시제품에 새로 만드는 연결이며 실제 사내 MES의 계약을 뜻하지 않는다.

| 연결 | 요청 | 응답 |
|---|---|---|
| 연습용 MES `GET /batches/summary` | 조건 없음 | `totalBatches`, `riskBatches`, `averageDefectRate`, `averageQualityScore`. 자료가 비면 평균은 `null`. |
| 연습용 MES `GET /batches` | `risk=all` 또는 `risk=only`, `page`는 1부터 | `items`, `total`, `page`, `pageSize`(20). 원본 순서, 배치의 확인된 네 항목만. 빈 페이지는 빈 `items`. |
| 연습용 MES `GET /batches/{batchId}` | 시제품 배치 번호 | 배치 하나, 없으면 404. |
| 앱 `GET /api/capa/{batchId}` | 선택한 위험 배치 | `record`에 조치 전에는 `null`, 이후에는 `problem`, `cause`, `action`. |
| 앱 `PUT /api/capa/{batchId}` | 비어 있지 않은 `problem`, `cause`, `action` | 저장된 `record`. 잘못된 입력이나 위험이 아닌 배치는 400, 없는 배치는 404, 연습 연결이나 DB 장애는 오류로 응답한다. |
| 앱 `POST /api/chat` | `question`, 최대 여섯 개의 이전 질문 `history` | 확인된 품질 자료로 채운 화면 명세. 지원 밖 질문에는 안내를 표시한다. 모델이나 DB 실패를 자료 없음과 구분한다. |
| 앱 `GET /api/rows` | `id`와 `page`(0부터) | 페이지당 최대 20개 `rows`, 전체 `total`, `page`, `pageSize`. 모르는 ID는 404와 한국어 안내. |

화면 주소는 `/` 하나다. 페이지의 주 제목은 “생산 품질 대시보드”. 품질 요약·배치 목록·시정조치 양식은 각각 다른 역할을 하며, 챗봇은 오른쪽 아래 버튼으로 연다. 조회 실패·빈 목록·저장 실패를 각각 표시한다. 챗봇은 같은 대화의 이전 조건을 이어가며 범위가 맞지 않으면 답을 지어내지 않는다.

# 데이터 구조: 공급사 품질·납기 스코어카드

| 대상 | 값 | 규칙 |
|---|---|---|
| 기존 `quality_batches` | `row_number`(배치 키), `supplier_quality`(숫자), `delivery_delay`(정수) | 원본 3,240행을 그대로 읽는다. 화면 번호는 기존과 같은 `PQ-0001` 형식이다. |
| 스코어카드 항목 `ScorecardItem`(화면용) | `batchId`(배치 번호), `supplierQuality`(원본 자릿수 문자열), `deliveryDelay`(정수), `lowQuality`·`longDelay`(이유 표시 여부) | `supplier_quality < 85`, `delivery_delay >= 4`를 각각 계산한다. 두 값에 단위를 붙이지 않는다. |
| `supplier.improvement_requests` | `row_number`(기본 키 및 `quality_batches.row_number` 참조), `request_text`(필수 글) | 배치당 없거나 한 건이다. 공백만 있는 내용은 저장하지 않는다. 앱에서는 앞뒤 공백을 뺀 1~4,000자를 받는다. |

처음 저장하면 해당 배치에 한 건이 생긴다. 다음 저장은 같은 키의 내용만 갱신한다. 삭제, 상태, 이력은 제공하지 않는다. 기존 `capa.corrective_actions`, 품질 원본, 챗봇의 읽기 권한은 변경하지 않는다.

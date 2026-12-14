# 용어집

| 용어 | 뜻 | 코드 이름 |
|---|---|---|
| 생산 배치 | 품질을 확인하는 생산 묶음. 이 시제품에서는 파일 한 행이다. | `quality_batches` |
| 배치 번호 | 원본 행 순서로 붙이는 시제품 전용 번호 | `batchId` |
| 위험 배치 | 원본 위험값이 `1`인 배치 | `DefectStatus`, `defectStatus` |
| 불량률 | 원본 값 그대로 %로 읽는 숫자 | `DefectRate`, `defectRate` |
| 품질점수 | 원본의 배치별 품질 점수 | `QualityScore`, `qualityScore` |
| 시정조치(CAPA) | 위험 배치의 문제·원인·조치 내용 한 건 | `corrective_actions` |
| 스코어카드 항목 | 기존 배치 번호로 구별하는 공급사 품질·납기 목록의 한 줄 | `batchId` |
| 공급사 품질 값 | 원본에 기록된 공급사 품질 수치. 배치 품질점수와 다르며 단위는 알 수 없다. | `SupplierQuality`, `supplier_quality` |
| 납기 지연 값 | 원본에 기록된 납기 지연 수치. 단위는 알 수 없다. | `DeliveryDelay`, `delivery_delay` |
| 공급사 개선 요청 | 배치 하나에 남기는 요청 내용 한 건. 시정조치와 별개다. | `supplier.improvement_requests`, `requestText` |
| MES | 회사의 생산 품질 시스템. 이 시제품에서는 연습용 연결만 쓴다. | `api`, `API_BASE_URL` |

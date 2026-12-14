# 용어집

| 용어 | 뜻 | 코드 이름 |
|---|---|---|
| 생산 배치 | 품질을 확인하는 생산 묶음. 이 시제품에서는 파일 한 행이다. | `quality_batches` |
| 배치 번호 | 원본 행 순서로 붙이는 시제품 전용 번호 | `batchId` |
| 위험 배치 | 원본 위험값이 `1`인 배치 | `DefectStatus`, `defectStatus` |
| 불량률 | 원본 값 그대로 %로 읽는 숫자 | `DefectRate`, `defectRate` |
| 품질점수 | 원본의 배치별 품질 점수 | `QualityScore`, `qualityScore` |
| 시정조치(CAPA) | 위험 배치의 문제·원인·조치 내용 한 건 | `corrective_actions` |
| MES | 회사의 생산 품질 시스템. 이 시제품에서는 연습용 연결만 쓴다. | `api`, `API_BASE_URL` |

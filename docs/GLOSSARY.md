# 용어

| 용어 | 뜻 | 근거 |
| --- | --- | --- |
| 배치 (`Batch`) | 원본 CSV 한 행에 해당하는 생산 기록 | 2026-12-10 원 요청: “각 행에 행 순서대로 BATCH-0001~3240 번호” |
| 위험 배치 | 불량률이 현재 경고 기준을 초과한 배치 | 원 요청: “불량률 4.5 초과”; `.scratch/interview.md` Q-001·002 |
| 경고 기준 | 위험 배치를 가르는 브라우저별 설정. 기본 4.5 | `.scratch/interview.md` Q-001·002 |
| 평균 다운타임 비율 | 각 배치의 다운타임 비율 평균. 시간으로 바꾸지 않고 `%`로 표시 | `data/manufacturing_defect_dataset.csv`의 `DowntimePercentage`; `docs/OPEN_QUESTIONS.md` Q-005 (2026-12-11) |
| 시정조치 (`ActionItem`) | 배치에 붙는 담당자, 조치 내용, 상태 한 건 | 원 요청: “담당자, 조치 내용, 상태(열림/진행/완료)”; `.scratch/interview.md` Q-002 |
| 워킹 스켈레톤 | 가짜 응답 한 건을 비공개 화면에 표시하는 최소 실행 경로 | Q-004 승인, `docs/OPEN_QUESTIONS.md` |

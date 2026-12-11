# 용어

| 용어 | 뜻 | 근거 |
| --- | --- | --- |
| 배치 (`Batch`) | 원본 CSV(`data/manufacturing_defect_dataset.csv`) 한 행에 해당하는 생산 기록(`id`, `defectRate`, `downtimePercentage`). 1행부터 순서대로 `BATCH-0001`~`BATCH-3240`을 부여하며 원본을 수정하지 않는다 | 2026-12-10 원 요청: “각 행에 행 순서대로 BATCH-0001~3240 번호”; `app/src/features/quality/domain/quality-rules.ts` |
| 품질 요약 (`QualitySummary`) | 전체 배치 수, 반올림 전 원본 값 기준 평균 불량률, 현재 경고 기준에 따른 위험 배치 수, 평균 다운타임 비율 4개 지표 | 원 요청; `computeQualitySummary` (`app/src/features/quality/domain/quality-rules.ts`) |
| 위험 배치 | 반올림 전 원본 불량률이 현재 경고 기준을 엄격히 초과(`defectRate > threshold`)한 배치. 기준과 같은 값은 위험이 아니다 | 원 요청: “불량률 4.5 초과”; `isRiskBatch` (`app/src/features/quality/domain/quality-rules.ts`) |
| 경고 기준 (`WarningThreshold`) | 위험 배치를 가르는 브라우저별 설정(`0~100` 유효 소수, 기본 `4.5`). `localStorage` 키 `quality-dashboard.warning-threshold`에 저장한다 | Q-001·002 (`docs/DOMAIN.md`); `parseWarningThreshold`, `useWarningThreshold` |
| 조건부 소수 자릿수 | 불량률을 기본 소수 둘째 자리(`%`)로 표시하되, 실제 값이 경고 기준과 다른데 반올림 결과가 기준과 같게 보일 때만 차이가 드러날 때까지 소수 자릿수를 늘리는 표시 규칙 | `docs/OPEN_QUESTIONS.md` Q-006 (2026-12-11); `formatDefectRate` |
| 평균 다운타임 비율 | 전체 배치의 원본 다운타임 비율 산술평균. 시간으로 바꾸지 않고 `%`로 표시한다 | `data/manufacturing_defect_dataset.csv`의 `DowntimePercentage`; `docs/OPEN_QUESTIONS.md` Q-005 (2026-12-11) |
| 시정조치 (`ActionItem`) | 원 요청·인터뷰에 정의된 배치별 담당자·조치 내용·상태(열림/진행/완료) 개념. 현재 앱에는 포함하지 않는다 | 원 요청; Q-001·002 (`docs/DOMAIN.md`) |
| 워킹 스켈레톤 | 가짜 응답 한 건을 비공개 확인 화면(`/`)에 표시하는 최소 실행 경로 | Q-004 승인, `docs/OPEN_QUESTIONS.md` |

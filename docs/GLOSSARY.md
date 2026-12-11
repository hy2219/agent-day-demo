# 용어

| 용어 | 뜻 | 근거 |
| --- | --- | --- |
| 배치 (`Batch`) | 원본 CSV(`data/manufacturing_defect_dataset.csv`) 한 행에 해당하는 생산 기록(`id`, `defectRate`, `downtimePercentage`, `actionItem`). 1행부터 순서대로 `BATCH-0001`~`BATCH-3240`을 부여하며 원본을 수정하지 않는다 | 2026-12-10 원 요청: “각 행에 행 순서대로 BATCH-0001~3240 번호”; `app/src/features/quality/domain/quality-rules.ts`, `app/src/types/api.ts` |
| 품질 요약 (`QualitySummary`) | 전체 배치 수, 반올림 전 원본 값 기준 평균 불량률, 현재 경고 기준에 따른 위험 배치 수, 평균 다운타임 비율 4개 지표 | 원 요청; `computeQualitySummary` (`app/src/features/quality/domain/quality-rules.ts`) |
| 위험 배치 | 반올림 전 원본 불량률이 현재 경고 기준을 엄격히 초과(`defectRate > threshold`)한 배치. 기준과 같은 값은 위험이 아니다 | 원 요청: “불량률 4.5 초과”; `isRiskBatch` (`app/src/features/quality/domain/quality-rules.ts`) |
| 경고 기준 (`WarningThreshold`) | 위험 배치를 가르는 브라우저별 설정(`0~100` 유효 소수, 기본 `4.5`). `localStorage` 키 `quality-dashboard.warning-threshold`에 저장한다 | Q-001·002 (`docs/DOMAIN.md`); `parseWarningThreshold`, `useWarningThreshold` |
| 조건부 소수 자릿수 | 불량률을 기본 소수 둘째 자리(`%`)로 표시하되, 실제 값이 경고 기준과 다른데 반올림 결과가 기준과 같게 보일 때만 차이가 드러날 때까지 소수 자릿수를 늘리는 표시 규칙 | `docs/OPEN_QUESTIONS.md` Q-006 (2026-12-11); `formatDefectRate` |
| 평균 다운타임 비율 | 전체 배치의 원본 다운타임 비율 산술평균. 시간으로 바꾸지 않고 `%`로 표시한다 | `data/manufacturing_defect_dataset.csv`의 `DowntimePercentage`; `docs/OPEN_QUESTIONS.md` Q-005 (2026-12-11) |
| 시정조치 (`ActionItem`) | 배치 번호(`batchId`)로 식별되는 배치당 최대 1건의 시정조치 기록(`assignee`, `content`, `status`, `version`, `updatedAt`). 신규 등록은 기존 조치가 없고 현재 경고 기준에서 위험 배치인 경우만 허용하며, 로컬 JSON 저장소(기본 `.scratch/action-items.json`)에 직렬·원자적으로 영속 저장한다 | 원 요청; Q-001·002 (`docs/DOMAIN.md`); `app/src/types/api.ts`, `app/src/testing/mocks/action-items-store.ts` |
| 시정조치 상태 (`ActionStatus`) | 시정조치의 3단계 선형 상태(`open` = “열림”, `in_progress` = “진행”, `done` = “완료”). 신규 등록 시 항상 “열림”이며 수정 시 “열림 → 진행 → 완료” 순서 전이와 현재 상태 유지(완료 상태 내용 수정 포함)만 허용한다 | Q-002 `status_transitions=a`; `canTransitionActionStatus`, `getNextActionStatuses` (`app/src/features/quality/domain/action-item-rules.ts`) |
| 낙관적 동시성 충돌 (`ACTION_ITEM_CONFLICT`) | 동일 배치에 중복 시정조치 등록 또는 최신 `version`과 다른 `expectedVersion`으로 수정 요청이 들어온 상태(`409`). 덮어쓰지 않고 `latestActionItem`을 반환하며, 화면은 입력 초안을 보존한 채 최신 기록을 표시하고 사용자가 “최신 기록을 기준으로 다시 저장”을 선택할 때만 최신 `version`으로 재전송한다 | `docs/OPEN_QUESTIONS.md` Q-006 3a (2026-12-11); `ActionItemConflictError` (`app/src/testing/mocks/action-items-store.ts`), `ActionItemDrawer` (`app/src/features/quality/components/action-item-drawer.tsx`) |
| 워킹 스켈레톤 | 가짜 응답 한 건을 비공개 확인 화면(`/`)에 표시하는 최소 실행 경로 | Q-004 승인, `docs/OPEN_QUESTIONS.md` |

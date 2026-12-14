# 승인 후 실행과 확인

저장소 Codespace에서 Docker Compose, Yarn, 기존 Copilot 비밀 설정을 사용한다. 아래는 구현 이후에 하는 확인이다.

```bash
bash scripts/demo.sh
docker compose ps
yarn workspace app lint
yarn workspace @repo/ui lint
yarn workspace app check-types
yarn workspace @repo/ui check-types
yarn workspace app build
curl -fsS http://localhost:3000/
curl -fsS http://localhost:8080/batches/summary
```

1. **F-01 품질 요약**: 화면에 전체 3,240건, 위험 2,723건, 평균 불량률 2.75%, 평균 품질점수 80.13이 보이는지 확인한다. DB의 행 수·위험 건수·평균과 대조한다.
2. **F-02 배치 목록**: 첫 배치가 `PQ-0001`인지 확인한다. 전체에서 위험 보기로 바꾸고 둘째 페이지를 열어 20건의 새 목록, 위험 표시, 동일한 전체 요약을 확인한다. 1280px·390px에서 사용 버튼이나 표가 화면 밖에 고정되지 않는지 본다.
3. **F-03 시정조치**: 위험 배치에 연습용 문제·원인·조치를 저장한다. 양식을 다시 열어 저장한 뒤 내용을 수정하고, 다시 열어 수정본과 배치당 한 건만 남았음을 확인한다. 공백 입력, 위험이 아닌 배치, 저장 실패도 확인한다.
4. **F-04 챗봇**: 읽기 계정으로 품질 뷰를 읽을 수 있고 원본·조치 스키마에 접근하거나 자료를 수정할 수 없는지 `psql`로 확인한다. `/api/chat`에 “위험 배치는 몇 건인가요?”를 보내 DB의 2,723과 대조한다. “위험 배치를 표로 보여 주세요”의 표 ID로 `/api/rows`의 0·1 페이지를 요청해 각 20건과 올바른 전체 건수를 확인한다. 자료에 없는 생산 날짜와 조치 질문에는 안내가 나오는지 확인한다.

품질 연결에 실패했을 때 숫자를 0으로 대신 표시하지 않는지도 확인한다. 데모 기록에는 실제 회사 자료나 비밀을 입력하지 않는다.

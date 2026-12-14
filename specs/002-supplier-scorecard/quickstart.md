# 승인 후 스코어카드 확인

저장소 Codespace에서 기존 Docker Compose와 Yarn을 사용한다. 기존 DB 저장 공간은 지우지 않는다.

```bash
bash scripts/demo.sh
docker compose ps
yarn lint
yarn check-types
yarn build
curl -fsS http://localhost:3000/supplier-scorecard
docker compose exec -T db psql -U app -d app -c 'SELECT count(*) FROM quality_batches;'
```

1. **F-05 / 원본과 강조**: 3,240건인지 확인한다. 첫 페이지에서 `PQ-0001`(강조 없음), `PQ-0002`(지연만, 값 4), `PQ-0003`(품질만), `PQ-0020`(두 이유)을 원본 CSV·DB와 대조한다. 품질 85에서 품질 이유가 붙지 않는 것은 비교 규칙에 경계값을 넣어 확인한다. 표시값에 단위·반올림이 없는지 보고 2페이지 첫 줄이 `PQ-0021`인지 확인한다.
2. **F-06 / 저장과 수정**: 강조된 배치와 강조되지 않은 배치에 서로 다른 연습용 요청을 남긴다. 새로고침 후 각 양식을 다시 열고 한 요청을 수정한다. [조회 주소](contracts/interfaces.md)와 `psql`에서 배치당 한 건이고 다른 요청과 시정조치가 그대로인지 확인한다. 공유 기록은 덮어쓰지 않는다.
3. **오류와 화면**: 공백 요청이 저장되지 않고 없는 배치는 404인지 확인한다. 범위를 벗어난 페이지와 읽기·쓰기 실패는 각각 안내하며 실패한 저장의 입력을 지우지 않는지 확인한다. 서비스 장애가 필요한 확인은 공유 서비스를 중단하지 않는 별도 환경에서 한다. 1280px와 390px에서 링크, 목록 이동, 양식과 챗봇이 겹치거나 잘리지 않는지 본다.
4. **기존 동작**: [기존 확인 절차](../001-production-quality/quickstart.md)로 품질 현황, 위험 목록, 시정조치, 챗봇을 확인한다. 챗봇의 읽기 계정은 새 요청을 읽거나 수정할 수 없어야 한다.

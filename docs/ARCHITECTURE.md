# 구성

생산 품질 화면은 연습용 MES에서 읽고, 스코어카드는 같은 품질 자료를 DB에서 읽는다. 시정조치와 개선 요청은 서로 다른 DB 영역에 저장한다. 챗봇은 확인된 배치 품질 항목만 읽는다.

## 스택
- Next.js 16.5.1(App Router), React 19.3.1, TypeScript 6.0.3. 화면은 `ui/` 디자인 라이브러리(`@repo/ui`).
- yarn workspaces: `app/`, `ui/`
- 챗봇: Copilot SDK 1.0.34와 JSON Render 0.24.0. 질문 원문, 조회 결과와 조치 내용은 모델에 보내지 않는다. 모델은 답변 부품을 배치하고, 앱이 DB 숫자와 표를 채운다.

## 폴더
| 폴더 | 내용 |
|---|---|
| `app/` | Next.js 앱 |
| `ui/` | 디자인 라이브러리: 컴포넌트, 테마, 토큰 |
| `data/` | 데이터 파일(시작할 때 DB로 적재) |
| `db/init/` | DB 테이블 정의·적재 SQL |
| `mocks/api/` | WireMock 매핑(외부 API mock) |
| `scripts/demo.sh` | mock과 앱 실행 |

## 서비스 (`compose.yaml`)
| 서비스 | 이미지 | 포트 | 지금 | 나중에 |
|---|---|---|---|---|
| db | postgres:17.12 | 로컬 5432 | 품질 사본·시정조치·개선 요청을 `quality_data` 저장 공간에 보관 | 운영 연결 없음 |
| api | wiremock/wiremock:3.13.2 | 로컬 8080 | 파일을 바탕으로 품질을 돌려주는 연습용 MES 연결 | 실제 MES 연결은 이번 범위 밖 |

## 환경변수 (`app/.env.example`)
| 이름 | mock 값 | 뜻 |
|---|---|---|
| `DATABASE_URL` | `postgres://app:app@localhost:5432/app` | 스코어카드 조회와 시정조치·개선 요청 저장용 연습 연결 |
| `API_BASE_URL` | `http://localhost:8080` | 연습용 MES 주소 |
| `READONLY_DATABASE_URL` | `postgres://app_readonly:app_readonly@localhost:5432/app` | 챗봇의 읽기 전용 연결. `batch_quality` 보기만 읽을 수 있다. |
| `GENERATIVE_UI_MODEL` | `claude-haiku-5.5` | 챗봇에 쓰는 모델 |
| `COPILOT_GITHUB_TOKEN` | Codespace 비밀 설정에 보관 | Copilot 호출 권한. 값은 파일에 넣지 않으며 기존 `GITHUB_TOKEN`도 지원 |

위험 판정은 원본의 `DefectStatus=1`이며 별도 불량률 기준은 없다. 목록과 챗봇 표는 각각 20건씩 표시한다. 챗봇 표 조회 주소는 앱 재시작 또는 30분 뒤에 만료되므로 다시 질문하면 된다.

## 실행
`bash scripts/demo.sh`로 서비스와 앱을 시작한다. 앱은 `.devcontainer/devcontainer.json`의 첫 포트인 **3000**에서 열리고, 로그는 `.scratch/app.log`에 남는다. 원본에서 WireMock 응답을 다시 만들려면 `node scripts/generate-mes-mock.mjs`를 실행한다. DB의 원본 적재는 저장 공간을 처음 만들 때만 실행된다. [실행 확인 순서](../specs/001-production-quality/quickstart.md).

## 공급사 품질·납기 스코어카드

`/supplier-scorecard`는 `DATABASE_URL`로 기존 Postgres의 `quality_batches`에서 배치별 두 원본 값을 20건씩 읽는다. 품질 값 85 미만과 납기 지연 값 4 이상을 각각 표시한다. 개선 요청은 별도 `supplier.improvement_requests`에 배치당 한 건 저장한다. `scripts/demo.sh`는 기존 DB와 기록을 유지한 채 이 저장 공간을 준비한다. 추가 환경변수, 비밀, 포트, 외부 연동은 없다. 기존 WireMock과 챗봇의 읽기 범위는 그대로다. [실행 확인 순서](../specs/002-supplier-scorecard/quickstart.md).

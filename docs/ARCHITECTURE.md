# 구성

기존 실행 틀 위에 아래 기능을 추가할 계획이며 아직 구현하지 않았다.

## 스택
- Next.js 16.5.1(App Router), React 19.3.1, TypeScript 6.0.3. 화면은 `ui/` 디자인 라이브러리(`@repo/ui`).
- yarn workspaces: `app/`, `ui/`
- 챗봇은 Copilot SDK와 JSON Render로 구성한다. 새 패키지 버전은 설치할 때 고정한다.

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
| db | postgres:17.12 | 5432 | 원본 품질 사본과 시정조치를 담는 Codespace 데이터베이스 | 운영 연결 없음 |
| api | wiremock/wiremock:3.13.2 | 8080 | 파일을 바탕으로 품질을 돌려주는 연습용 MES 연결 | 실제 MES 연결은 이번 범위 밖 |

## 환경변수 (`app/.env.example`)
| 이름 | mock 값 | 뜻 |
|---|---|---|
| `DATABASE_URL` | `postgres://app:app@localhost:5432/app` | 조치 저장용 연습 연결 |
| `API_BASE_URL` | `http://localhost:8080` | 연습용 MES 주소 |
| `READONLY_DATABASE_URL` (계획) | `postgres://app_readonly:app_readonly@localhost:5432/app` | 챗봇의 읽기 전용 연결 |
| `GENERATIVE_UI_MODEL` (계획) | `claude-haiku-5.5` 후보 | 챗봇에 쓰는 모델. 실행 시 사용할 수 있는 버전 확인 |
| `COPILOT_GITHUB_TOKEN` (계획) | Codespace 비밀 설정에 보관 | Copilot 호출 권한. 값은 파일에 넣지 않으며 기존 `GITHUB_TOKEN`도 지원 |

## 실행
구현 후 `bash scripts/demo.sh`로 서비스와 앱을 시작한다. 앱은 `.devcontainer/devcontainer.json`의 첫 포트인 **3000**, 로그는 `.scratch/app.log`에 남는다. [실행 확인 순서](../specs/001-production-quality/quickstart.md).

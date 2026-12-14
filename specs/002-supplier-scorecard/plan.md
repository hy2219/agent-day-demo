# 구현 계획: 공급사 품질·납기 스코어카드

**브랜치**: `proto/supplier-scorecard` | **날짜**: 2026-12-14 | **입력**: [기능 명세](spec.md)

## 요약

품질 대시보드에서 별도 스코어카드를 연다. 기존 배치 번호당 한 줄에 공급사 품질 값과 납기 지연 값을 표시한다. 품질 값이 85 미만이거나 지연 값이 4 이상이면 해당 이유를 모두 표시한다. 어느 배치든 개선 요청 내용 한 건을 남기거나 수정할 수 있다. 화면은 기존 품질 파일이 적재된 연습용 Postgres에서 읽고 조치와 분리된 공간에 요청을 저장한다.

## 기술 환경

- **언어·화면**: 기존 TypeScript 6.0.3, Next.js 16.5.1 App Router, React 19.3.1, `@repo/ui`. 새 라이브러리 없음.
- **저장·연동**: 기존 Postgres 17.12 및 `pg` 연결 사용. WireMock 3.13.2는 기존 기능에서 그대로 사용한다. 새 외부 연결·환경변수·비밀 없음.
- **대상·규모**: 저장소 Codespace 웹 앱, 기존 3,240배치, 배치당 한 건. 번호 순서로 페이지당 20건 조회하며 원본 전체나 요청 본문을 목록으로 보내지 않는다.
- **제약·확인**: 원본 수치와 기존 기능은 바꾸지 않는다. 1280px·390px에서 페이지와 양식을 확인한다. 별도 테스트 모음 없이 빌드·타입·린트와 [확인 절차](quickstart.md)를 실행한다.

## 프로젝트 원칙 확인

| 원칙 | 설계에 반영 |
|---|---|
| I. 승인한 계획 | 구현 승인 전에는 문서만 반영한다. |
| II. 외부 시스템 대체 | 기존 연습용 DB와 WireMock을 재사용하고 실서비스에는 연결하지 않는다. |
| III. 기존 디자인 | Link, Card, Table, Badge, Button, Dialog, Textarea 및 기존 디자인 토큰을 쓴다. |
| IV. 권한 분리 | 품질 원본은 읽기만 한다. 개선 요청은 별도 영역에 쓰고 챗봇의 읽기 범위와 기존 시정조치는 바꾸지 않는다. |
| V. 사용 흐름 확인 | 네 가지 강조 결과, 요청 저장·재열기·수정, 실패와 빈 목록, 기존 기능을 확인한다. |

설계 전·후 위반 없음.

## 저장소 구조

```text
specs/002-supplier-scorecard/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── contracts/interfaces.md
├── quickstart.md
└── tasks.md
app/src/
├── app/page.tsx
├── app/supplier-scorecard/
├── app/api/supplier-improvement-requests/[batchId]/route.ts
└── lib/supplier-scorecard.ts
db/init/003-supplier-improvement-requests.sql
scripts/demo.sh
```

대시보드에 스코어카드 링크, 스코어카드에 돌아가기 링크를 추가한다. 페이지 번호는 주소에 유지한다. 강조는 색뿐 아니라 글로 표시하고 좁은 화면에서도 수치나 요청 버튼에 접근할 수 있게 한다. 요청 양식은 선택한 배치의 저장본만 가져온다. 기존 DB를 지우지 않고 데모 시작 때 새 저장 공간을 준비한다. 구체적인 선택은 [설계 결정](research.md)과 [화면·연결 약속](contracts/interfaces.md)에 적었다.

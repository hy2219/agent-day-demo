# 구현 계획: 생산 품질 대시보드

**브랜치**: `proto/production-quality` | **날짜**: 2026-12-14 | **입력**: [기능 명세](spec.md)

## 요약

한 화면에서 품질 요약, 페이지를 넘길 수 있는 배치 목록, 위험 배치의 시정조치 양식을 제공한다. 화면의 품질값은 WireMock(연습용 MES 연결)에서 가져오고, Postgres는 시정조치를 저장한다. 오른쪽 아래 챗봇은 같은 원본에서 적재한 확인된 품질 항목만 읽어 숫자나 표를 표시한다.

## 기술 환경

- **언어와 화면**: TypeScript 6.0.3, Next.js 16.5.1 App Router, React 19.3.1, 기존 `@repo/ui`와 디자인 토큰.
- **저장 및 연동**: Postgres 17.12, WireMock 3.13.2, `pg` 8.23.1. Copilot SDK와 JSON Render 두 패키지는 설치 버전 고정.
- **대상**: 이 저장소의 Codespace, 한 개의 반응형 웹 화면(1280px·390px), 원본 3,240 배치, 배치당 조치 한 건.
- **응답 크기**: 화면과 챗봇 표를 페이지당 20건으로 제한한다. 화면에서 원본 전체를 내려받지 않는다. 응답 시간은 서비스 오류와 구별되도록 제한하고, 챗봇 조회 제한은 10초로 한다.
- **확인**: 기존 빌드·타입·린트를 통과시키고 [확인 절차](quickstart.md)로 실제 화면과 요청을 확인한다. 별도 테스트 모음은 추가하지 않는다.

## 프로젝트 원칙 확인

| 원칙 | 설계에 반영 |
|---|---|
| I. 승인한 계획 | 승인 전에는 문서와 원본 자료만 반영한다. |
| II. 외부 시스템 대체 | MES에 접속하지 않고 `compose.yaml`의 WireMock과 Postgres를 사용한다. Copilot은 기존 Codespace 연결을 사용한다. |
| III. 기존 디자인 | `ui/`의 Card, Badge, Button, Table, Dialog, Form을 우선 재사용한다. 없는 챗봇 부품을 같은 디자인으로 추가한다. |
| IV. 권한 분리 | 품질 원본은 읽기만 한다. 챗봇은 확인된 품질 항목만 별도 계정으로 읽으며 조치 스키마에는 접근하지 못한다. |
| V. 사용 흐름 확인 | 네 기능, 오류·빈 결과, 원본 대조, 모바일에서의 접근성을 확인한다. |

설계 전·후 위반 없음.

## 저장소 구조

```text
specs/001-production-quality/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── contracts/interfaces.md
├── quickstart.md
└── tasks.md
app/
├── .env.example
└── src/{app,config,lib}/
ui/src/components/{generative-catalog,generative-view,chat-widget}/
data/manufacturing_defect_dataset.csv
db/init/{000-readonly-role,001-schema,002-load}.sql
mocks/api/{mappings,__files}/
scripts/demo.sh
compose.yaml
```

기존 앱과 화면 부품을 확장한다. 메인 화면의 카드와 목록은 연습용 MES에서 읽고, 조치 양식은 선택한 위험 배치 번호에만 연결한다. 목록의 전체/위험 보기와 페이지는 주소에 유지하며 위험 보기 변경은 첫 페이지로 돌아간다. 배치 번호는 `PQ-0001` 형식, 소수 표시 자릿수는 두 자리로 한다. 자세한 연결 방식은 [설계 결정](research.md)과 [화면·연결 약속](contracts/interfaces.md)에 적었다.

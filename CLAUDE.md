# mood-receipt

개인 문화 경험을 영수증 형태로 기록하고 쌓아보는 노트 서비스

## 협업 방식

- **코딩은 Claude가 한다** (AI 코딩). Mogeum은 요구사항·방향·의사결정을 담당한다
- **기능 단위로 진행한다.** 한 기능을 끝내고 보고한 뒤 다음 기능으로 넘어간다
- Git 커밋/push은 Mogeum이 직접 한다 (Claude는 git 명령 실행 안 함)
- 기능 구현 전에 index.html 프로토타입으로 UI를 먼저 확인한다

## 기능 완료 시 필수 제출물

기능 하나가 끝날 때마다 아래 4개를 함께 보고한다.

1. **성능 지표** — 응답 시간, 번들 크기, 쿼리 수 등 해당 기능에 맞는 수치
2. **테스트 코드** — 기능 구현과 **동시에** 작성한다 (나중에 몰아서 쓰지 않는다)
   - 핵심 엣지케이스 필수: **에러 응답 / 빈 데이터 / 권한 없음**
   - 단위·통합: Vitest, E2E: Playwright
3. **Preview URL 파괴 테스트** — localhost는 네트워크 지연이 0ms라 문제가 안 보인다.
   배포 URL에서 아래 3가지를 반드시 확인한다.
   - 새로고침(F5) 연타
   - 네트워크 속도 Slow 3G
   - 비로그인 상태로 URL 직접 접근
4. **트러블슈팅 메모** — 터진 문제마다 4줄 기록 (증상 / 원인 / 해결 / 교훈)

## 문제 보고 원칙

- 문제가 생기면 **즉시 보고한다.** 혼자 우회하거나 숨기지 않는다
- 막히면 막혔다고 말한다. 추측으로 단정하지 않는다
- 테스트가 실패하면 실패했다고 출력과 함께 보고한다

## 기록 위치

| 경로 | 용도 |
| ---- | ---- |
| `docs/troubleshooting.md` | 4줄 메모 누적 (증상/원인/해결/교훈) |
| `docs/features/NN-기능명.md` | 기능별 보고서 (요구사항→결정→구현→지표→테스트) |
| `~/Documents/Obsidian Vault/mode-receipt-vault/01_작업로그/` | 날짜별 작업 로그 (옵시디언, 계속 갱신) |

## 상세 가이드

- `.claude/agents/index.md` — 전체 협업 방식 및 컨벤션
- `.claude/agents/planning.md` — 기획 및 기능 범위
- `.claude/agents/api.md` — 백엔드 개발 가이드
- `.claude/agents/frontend.md` — 프론트엔드 개발 가이드
- `.claude/agents/review.md` — 코드리뷰 가이드
- `.claude/agents/github.md` — GitHub 연동 정보

## 기술 스택

| 분류       | 기술                        |
| ---------- | --------------------------- |
| 모노레포   | Turborepo + pnpm workspaces |
| 백엔드     | NestJS (port 4000)          |
| 프론트엔드 | Next.js 16 (port 3000)      |
| ORM        | Prisma                      |
| DB         | PostgreSQL                  |
| 인증       | Google OAuth + JWT          |
| 공유 타입  | @mood-receipt/types         |
| 테스트     | Vitest + Playwright         |

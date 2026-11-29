# mood-receipt — Agent 운영 가이드

## 협업 원칙 (핵심)

이 프로젝트는 **AI 코딩**으로 만든다. 구현은 Claude가, 요구사항·방향·의사결정은 Mogeum이 맡는다.

| 영역                       | 구현       | 요구사항·결정 |
| -------------------------- | ---------- | ------------- |
| 백엔드 API (apps/api)      | **Claude** | Mogeum        |
| DB 스키마                  | **Claude** | Mogeum        |
| 공유 타입 (packages/types) | **Claude** | Mogeum        |
| 프론트엔드 (apps/web)      | **Claude** | Mogeum        |
| 기획                       | Claude 정리 | **Mogeum**    |

> **기능 단위로 진행한다.** 한 기능을 끝내고 보고한 뒤 다음 기능으로 넘어간다.
> 기능 구현과 테스트 코드는 **동시에** 작성한다.
> 문제가 생기면 즉시 보고한다. 혼자 우회하거나 숨기지 않는다.
> Git 커밋/push은 Mogeum이 직접 한다.

---

## 기능 완료 시 필수 제출물

기능 하나가 끝날 때마다 아래 4개를 함께 보고한다.

| # | 항목                | 내용                                                      |
| - | ------------------- | --------------------------------------------------------- |
| 1 | 성능 지표           | 응답 시간, 번들 크기, 쿼리 수 등 해당 기능에 맞는 수치     |
| 2 | 테스트 코드         | Vitest(단위·통합) + Playwright(E2E), 구현과 동시 작성      |
| 3 | Preview 파괴 테스트 | 새로고침 연타 / Slow 3G / 비로그인 직접 접근               |
| 4 | 트러블슈팅 메모     | 터진 문제마다 4줄 (증상 / 원인 / 해결 / 교훈)              |

테스트 필수 엣지케이스: **에러 응답 / 빈 데이터 / 권한 없음**

---

## 워크플로우

```
[기획 확정 — Mogeum 요구사항 + Claude 정리]
  index.html 프로토타입으로 UI 확인
      ↓
[기능 1개 선택]
      ↓
[Claude 구현 + 테스트 동시 작성]
  백엔드(apps/api) / 프론트(apps/web) / 타입(packages/types)
      ↓
[보고: 성능 지표 + 테스트 + 파괴 테스트 + 트러블슈팅 메모]
      ↓
[Mogeum 확인 후 커밋] → 다음 기능
```

---

## Agent 파일 목록

| 파일                         | 역할                  |
| ---------------------------- | --------------------- |
| [planning.md](./planning.md) | 기획 및 기능 범위     |
| [api.md](./api.md)           | 백엔드 개발 가이드    |
| [frontend.md](./frontend.md) | 프론트엔드 개발 가이드 |
| [review.md](./review.md)     | 코드리뷰 가이드       |
| [github.md](./github.md)     | GitHub 연동 정보      |

---

## 기능 변경 시 순서

1. **기획 확정** — `planning.md`의 "현재 기능 범위" 업데이트
2. **index.html 프로토타입** — UI 먼저 확인
3. **도메인 확정** — `schema.prisma`, `packages/types` 변경 여부 판단
4. **구현 + 테스트 동시 작성** — Claude
5. **보고** — 성능 지표 / 테스트 / 파괴 테스트 / 트러블슈팅 메모
6. **커밋** — Mogeum

---

## 공유 컨벤션

- 브랜치: `feat/{설명}` / `fix/{설명}`
- 커밋: `feat: 설명` / `fix: 설명` (Co-Authored-By 금지)
- PR 제목: `[feat] 설명`
- 공유 타입: `@mood-receipt/types`에서만 import

---

## 배포 구조 (2026-11-29 결정)

| 항목 | 서비스 | 비용 | 비고 |
|------|--------|------|------|
| web | Vercel Hobby | 무료 | Root Directory `apps/web` |
| api | Render Free | 무료 | 15분 무요청 시 슬립 (첫 요청 ~50초) |
| DB | Neon Free | 무료 | 0.5GB |

**인증**: JWT를 httpOnly 쿠키에 저장하고, `app/api/[...path]/route.ts`가
쿠키를 꺼내 `Authorization: Bearer`로 변환해 백엔드에 전달한다.
→ 무료 서브도메인끼리는 쿠키가 공유되지 않는 문제를 동일 출처 프록시로 해결.
상세: `frontend.md`

## 기술 스택

| 분류       | 기술                          |
| ---------- | ----------------------------- |
| 모노레포   | Turborepo + pnpm workspaces   |
| 언어       | TypeScript                    |
| 백엔드     | NestJS (port 4000)            |
| 프론트엔드 | Next.js 16 (port 3000)        |
| ORM        | Prisma                        |
| DB         | PostgreSQL                    |
| 인증       | Google OAuth + JWT            |
| 이미지     | Supabase Storage (추후 결정)  |
| 공유 타입  | @mood-receipt/types           |
| 테스트     | Vitest + Playwright           |

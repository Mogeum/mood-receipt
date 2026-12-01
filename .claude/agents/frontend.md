# 프론트엔드 개발 가이드

## 협업 방식

이 영역은 **Claude가 구현**한다. Mogeum은 요구사항과 방향을 정한다.
기능 단위로 진행하고, 기능이 끝나면 성능 지표·테스트·파괴 테스트·트러블슈팅 메모를 보고한다.
문제가 생기면 즉시 보고한다.

기능 구현 전에 **index.html 프로토타입**으로 UI를 먼저 확인한다.

---

## 폴더 구조 — 도메인 colocate

**라우트 폴더 안에 그 라우트가 쓰는 것을 전부 넣는다.** `features/` 같은 래퍼 층을 두지 않는다.

```
apps/web/app/
├── layout.tsx
├── providers.tsx                 # TanStack Query Provider
├── globals.css
│
├── _libs/                        # 공용 — 라우트 2개 이상이 쓰는 것만 올린다
│   ├── http-client/index.ts      # axios 인스턴스 (baseURL "/api")
│   ├── auth/                     # UserContext 등
│   └── components/               # Receipt 등 여러 라우트가 쓰는 컴포넌트
│
├── api/[...path]/route.ts        # 쿠키 → Authorization 헤더 번역 프록시
│
├── login/
│   ├── page.tsx
│   └── _actions.ts               # Server Action
│
├── notes/                        # 내 노트 (로그인 필요)
│   ├── page.tsx
│   ├── _api.ts                   # httpClient 호출
│   ├── _hooks.ts                 # queryOptions / useQuery / useMutation
│   ├── _model.ts                 # 타입 + 표시 로직
│   └── components/               # 이 라우트 전용 컴포넌트
│
├── receipt/[id]/                 # 영수증 상세 (공개)
│   ├── page.tsx
│   ├── _api.ts
│   └── _model.ts
│
└── receipts/
    └── new/                      # 영수증 작성 (로그인 필요)
        ├── page.tsx
        ├── _api.ts
        ├── _hooks.ts
        └── _model.ts
```

### 3층 분리

```
_api.ts     → httpClient 호출만. 비즈니스 로직 없음
_hooks.ts   → TanStack Query. queryKey 팩토리 + queryOptions + mutation
_model.ts   → 타입 정의 + 표시용 순수 함수
page.tsx    → 훅 호출 + 렌더
```

### 승격 규칙

- 처음에는 라우트 폴더 안에 둔다
- **두 번째 라우트가 같은 코드를 쓰기 시작하면** `_libs/`로 올린다
- 미리 공용 폴더를 만들지 않는다 (빈 추상화 층이 생긴다)

> 참고 구현: `~/WebstormProjects/todo-front`

---

## 인증 — 쿠키 → Bearer 프록시 (A-3)

JWT는 **httpOnly 쿠키**에 저장한다. 브라우저 JS가 토큰을 읽을 수 없다.

```
브라우저 ──→ /api/receipts            (동일 출처, 쿠키 자동 첨부)
              ↓  app/api/[...path]/route.ts
              ↓  쿠키에서 토큰 꺼내 Bearer 헤더로 변환
           API_URL/receipts + Authorization: Bearer ...
```

**왜 이 구조인가**

| 이유 | 설명 |
|------|------|
| 쿠키가 깨지지 않음 | `*.vercel.app` ↔ `*.onrender.com`은 브라우저가 다른 사이트로 취급 → `SameSite=Lax` 불가. 프록시를 거치면 동일 출처가 된다 |
| 도메인 비용 0원 | 커스텀 도메인을 사지 않아도 쿠키 인증이 동작한다 |
| 백엔드가 단순해짐 | NestJS는 쿠키를 모르고 표준 `Authorization` 헤더만 처리한다 |
| XSS에 안전 | httpOnly라 JS가 토큰을 못 읽는다 |

**규칙**
- 클라이언트는 백엔드를 **직접 호출하지 않는다.** 반드시 `httpClient`(baseURL `/api`) 경유
- 쿠키 set/delete는 **서버만** 한다 (Route Handler 또는 Server Action)
- 401 응답 시 `/login`으로 리다이렉트 (http-client response 인터셉터)
- 나중에 커스텀 도메인을 사면 프록시를 제거하고 직접 호출로 바꿀 수 있다

---

## 배포

| 항목 | 서비스 | 비고 |
|------|--------|------|
| web | Vercel Hobby | Root Directory: `apps/web` |
| api | Render Free | 15분 무요청 시 슬립 → 첫 요청 ~50초 |
| DB | Neon Free | 0.5GB |

환경변수
- `API_URL` — Route Handler가 호출할 백엔드 주소 (서버 전용, `NEXT_PUBLIC_` 금지)

---

## 기술 스택

| 항목       | 기술                    |
| ---------- | ----------------------- |
| 프레임워크 | Next.js 16 (App Router) |
| 스타일     | Tailwind CSS v4         |
| 서버 상태  | TanStack Query          |
| HTTP       | axios                   |
| 테스트     | Vitest + Playwright     |
| 포트       | 3000                    |

---

## 개발 원칙

- API 호출은 `_api.ts` → `httpClient` 경유 (컴포넌트에서 직접 fetch 금지)
- 서버 상태는 TanStack Query. `queryKey`는 팩토리 객체로 관리
- Next.js App Router 사용 (pages router 금지)
- 타입은 `@mood-receipt/types`에서 import, 로컬 중복 정의 금지
- `as` 타입 캐스팅 금지 (http-client 인터셉터 예외)
- **기능 구현과 테스트 코드를 동시에 작성한다** (Vitest + Playwright)
  - 필수 엣지케이스: 에러 응답 / 빈 데이터 / 비로그인 접근
  - 로딩·에러 상태 UI를 반드시 구현하고 테스트한다
- 기능 완료 시 성능 지표 보고: 번들 크기, LCP, 요청 수
- **Preview URL 파괴 테스트 필수** — localhost는 지연이 0ms라 문제가 안 보인다
  - 새로고침(F5) 연타 → 깜빡임·무한 로딩 확인
  - Slow 3G → 로딩 상태 노출 확인
  - 비로그인 URL 직접 접근 → redirect 확인

---

## 페이지 구조

| 경로         | 설명             | 인증 필요 |
| ------------ | ---------------- | --------- |
| /            | 랜딩             | X         |
| /login       | 구글 로그인      | X         |
| /notes       | 내 노트 (목록)   | O         |
| /receipts/new | 영수증 작성     | O         |
| /receipt/:id | 영수증 상세      | X         |

---

## 영수증 디자인 특징

- 세로형 영수증 카드 (width 220px 기준)
- 테이프, 바코드, 점선/실선 구분선
- grayscale 이미지
- 카테고리별 색상 구분
- 현재 인라인 스타일 사용 (Tailwind 전환 여부 미결정)

---

## 내가 참고하는 파일

- `.claude/agents/planning.md` — 기획 및 기능 범위
- `.claude/agents/index.md` — 전체 협업 방식
- `packages/types/src/index.ts` — 공유 타입
- `docs/troubleshooting.md` — 트러블슈팅 기록

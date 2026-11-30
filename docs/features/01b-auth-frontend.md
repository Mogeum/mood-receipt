# 01b. 구글 로그인 — 프론트엔드

> 2026-11-30 · main

## 1. 요구사항

01a(백엔드 API)를 사용자가 실제로 쓸 수 있게 만든다.

- 로그인 화면 + 구글 버튼
- 구글 콜백에서 받은 JWT 를 httpOnly 쿠키로 보관
- 로그아웃
- 비로그인 상태로 `/notes` 직접 접근 시 차단

**완료 기준**: 브라우저에서 비로그인으로 `/notes` 에 접근하면 로그인 화면으로 이동한다.

### 작업을 3단계로 나눈 이유

처음에 프론트 전체를 한 턴에 구현하고 보고 없이 진행했다. Mogeum 지적을 받고
되돌린 뒤 아래로 나눴다. 단계마다 보고 → 판단 → 다음.

| 단계 | 내용 |
| --- | --- |
| 01b-1 | 로그인 화면 + 프록시 우회 라우트 |
| 01b-2 | 콜백(쿠키 발급) + 로그아웃 |
| 01b-3 | `/notes` 접근 차단 |

## 2. 의사결정

| 결정 사항 | 선택지 | 선택 | 이유 |
| --- | --- | --- | --- |
| 쿠키를 누가 심는가 | 백엔드 `Set-Cookie` / 프론트 서버 | **프론트 서버** | api(onrender.com)와 web(vercel.app)은 브라우저가 다른 사이트로 본다. 백엔드가 심은 쿠키는 web 요청에 첨부되지 않는다 |
| 토큰 전달 경로 | 쿠키 / 쿼리스트링 | **쿼리** | 위와 같은 이유. 백엔드는 토큰을 쿼리로 넘기고 프론트 서버가 httpOnly 쿠키로 바꾼다 |
| OAuth 시작 경로 | 프록시(`/api/...`) / 전용 라우트 | **전용 라우트** `/auth/google` | 프록시는 `fetch` 로 중계하므로 302 를 서버가 따라가버린다. 브라우저가 구글로 이동해야 한다 |
| 로그아웃 방식 | fetch / form POST | **form POST** | 쿠키 삭제는 서버만 가능. form 은 JS 가 꺼져도 동작한다. GET 이면 프리페치·크롤러가 로그아웃시킬 수 있다 |
| 인증 차단 위치 | Proxy(미들웨어) / 페이지 | **페이지** | 공식 인증 가이드: Proxy 는 "낙관적 검사"용이며 *"should not be your only line of defense"*. Proxy 는 `cacheComponents` 와의 상호작용도 문서화돼 있지 않다 |
| 세션 읽기 패턴 | `instant = false` / `<Suspense>` + `use cache: private` | **후자** | 전자는 프리렌더를 끄지 않는다(§4 트러블슈팅). 문서가 지정한 패턴이 후자다 |
| `server-only` | 설치 / import 제거 | **설치** | 이 파일은 백엔드 토큰을 다룬다. 클라이언트에 섞이면 빌드 타임에 막혀야 한다 |

## 3. 구현

```
apps/web/app/
├── login/page.tsx                      로그인 화면
├── auth/
│   ├── google/route.ts                 프록시 우회 → 백엔드로 302
│   ├── callback/route.ts               토큰 → httpOnly 쿠키 → /notes
│   ├── logout/route.ts                 쿠키 삭제 → 303 /login
│   └── __tests__/                      google, callback, logout
├── _libs/auth/
│   ├── session.ts                      requireUser / getCurrentUser
│   └── __tests__/session.test.ts
└── notes/
    ├── page.tsx                        Suspense 경계 + 인증
    └── _components/LogoutButton.tsx
```

### 로그인 흐름

```
/login  ──[a href]──→  /auth/google  ──302──→  API_URL/auth/google
                                                      │
                                                   302 ↓
                                              구글 동의 화면
                                                      │
                                                   302 ↓
                              API_URL/auth/google/callback  (JWT 발급)
                                                      │
                                       302 ?token=... ↓
                              /auth/callback  →  httpOnly 쿠키 심기
                                                      │
                                                   307 ↓
                                                   /notes
```

### 세션 읽기

`requireUser()` 는 `'use cache: private'` 안에서 `cookies()` 를 읽고,
실패하면 `redirect('/login')` 을 던진다. 문서 설명대로 redirect 는 값을
반환하지 않고 던지므로 캐시되지 않는다.

`/notes` 는 세션을 읽는 부분만 `<Suspense>` 안의 자식 컴포넌트로 분리했다.
덕분에 라우트가 `◐`(Partial Prerender) 로 빌드된다 — 정적 shell 을 먼저 보내고
인증 결과를 스트리밍한다.

`_libs/` 에 둔 이유: 콜백·로그아웃·`/notes` 세 곳이 세션을 쓰기 시작했다.
두 번째 사용처가 생긴 뒤에 올렸다 (미리 만들지 않는다).

### `as` 캐스팅 제거

`parseUser()` 는 백엔드 응답을 `as User` 로 믿지 않고 필드별로 런타임 검증한다.
객체에서 키를 꺼낼 때도 `as Record<string, unknown>` 대신 `in` + `Reflect.get` 으로
좁혔다. 프로젝트 규칙상 `as` 를 쓰지 않는다.

## 4. 성능 지표

| 항목 | 측정값 | 기준 |
| --- | --- | --- |
| `/login` 응답 | 1.1 ms | 정적 |
| `/auth/google` 응답 | 1.1 ms | DB 미접근 |
| `/auth/callback` 응답 | 1.4 ms | DB 미접근 |
| `/auth/logout` 응답 | 1.2 ms | DB 미접근 |
| `/notes` 비로그인 | 8.9 ms | 쿠키 없으면 백엔드 호출 안 함 |
| `/login` HTML | 8,120 bytes | |
| 쿼리 수 | 0 | 토큰 검증은 백엔드 담당 |

## 5. 테스트

**단위 30개** (Vitest) — 이 기능에서 20개 추가

| 파일 | 수 | 커버한 엣지케이스 |
| --- | --- | --- |
| `auth/__tests__/google.test.ts` | 3 | **에러 응답**: `API_URL` 누락 |
| `auth/__tests__/callback.test.ts` | 4 | **빈 데이터**: token 없음 / 빈 문자열 |
| `auth/__tests__/logout.test.ts` | 1 | 303 (307 이면 /login 에 POST) |
| `_libs/auth/__tests__/session.test.ts` | 12 | **권한 없음**: 쿠키 없음 / 401. **에러 응답**: 백엔드 불통 / 타입 불일치. **빈 데이터**: `{}` |

**E2E 5개** (Playwright) — curl 로는 검증할 수 없는 영역

| 검증 |
| --- |
| 비로그인 `/notes` → 로그인 화면 |
| 위조 토큰으로 접근 차단 |
| 노트 내용 비노출 |
| 로그인 화면 렌더 |
| 로그인 버튼이 프록시 우회 경로를 가리킴 |

E2E 는 `pnpm build && pnpm start` 로 돌린다. `cacheComponents` 의 프리렌더는
프로덕션 빌드에서만 동작하므로 dev 로 돌리면 §4 의 버그를 놓친다.

## 6. Preview 파괴 테스트

- [x] 새로고침(F5) 연타 — `/login` 20회, `/auth/google` 20회, `/notes` 30회 → 비정상 0건
- [ ] Slow 3G — Render 배포 후
- [x] **비로그인 URL 직접 접근** — 차단 확인 (브라우저). 노트 내용 유출 0/30

로컬 프로덕션 빌드에서 수행했다. Preview URL 테스트는 api 가 Render 에 올라간 뒤.

## 7. 남은 것

- api 를 Render(Singapore) 에 배포 → Vercel `API_URL` 설정 → Google Console 에 콜백 URL 추가
- Preview URL 에서 Slow 3G 및 실제 구글 로그인 왕복 확인
- 로컬 `next start` 에서 쿠키에 `Secure` 가 붙는다 (`NODE_ENV=production`). 배포는 HTTPS 라 정상이지만, 로컬 프로덕션 빌드로 로그인 유지를 확인할 때 걸릴 수 있다. 실제 브라우저로 미확인
- 루트 페이지(`/`)는 아직 Next 기본 템플릿. 01b 범위 외
- `app/api/__tests__/route.test.ts` 에 `as never`, `as Record` 가 남아 있다 (01a 이전 코드)

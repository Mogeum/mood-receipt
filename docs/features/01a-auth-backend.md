# 01a. 구글 로그인 — 백엔드

> 2026-11-30 · `apps/api`
> 프론트는 [01b](./01b-auth-frontend.md) 로 분리

## 1. 요구사항

구글 OAuth 로 로그인하고 JWT 를 발급하는 API.

| 엔드포인트 | 설명 | 인증 |
|---|---|---|
| `GET /auth/google` | 구글 동의 화면으로 리다이렉트 | X |
| `GET /auth/google/callback` | 콜백. JWT 발급 후 프론트로 리다이렉트 | X |
| `GET /auth/me` | 내 정보 | **O** |

### 완료 기준

프론트가 없으면 "로그인된다"를 눈으로 볼 수 없다.
그래서 **엔드포인트가 명세대로 응답하는지**를 완료 기준으로 둔다.

## 2. 의사결정

| 결정 사항 | 선택지 | 선택 | 이유 |
|---|---|---|---|
| 토큰 전달 | 쿠키 직접 심기 / 쿼리로 넘기기 | **쿼리** | api·web 도메인이 달라 백엔드가 심은 쿠키는 web 에 전달되지 않는다 |
| 토큰 추출 | 쿠키 / `Authorization` 헤더 | **헤더** | 쿠키↔헤더 변환은 Next Route Handler 담당. 백엔드는 표준만 안다 |
| 유저 생성 | `create` / `upsert` | **upsert** | 재로그인 시 구글에서 바꾼 이름·사진을 최신화 |
| 식별자 | email / googleId | **googleId** | 구글 계정의 불변 식별자. email 은 바뀔 수 있다 |
| CORS | 열기 / 안 열기 | **안 열기** | 브라우저는 프록시만 호출. 서버→서버에는 CORS 가 없다 |
| scope | 최소 / 넓게 | `email` `profile` | 스키마가 쓰는 건 email·name·avatarUrl 뿐 |

### 왜 토큰을 쿼리로 넘기나

```
구글 ──→ api/auth/google/callback  (JWT 발급)
          ↓ redirect
       web/auth/callback?token=...  ← 프론트 서버가 httpOnly 쿠키로 심는다
          ↓ redirect
       web/notes
```

백엔드(`onrender.com`)가 `Set-Cookie` 를 보내도 브라우저는 그 쿠키를
web(`vercel.app`) 요청에 첨부하지 않는다. 다른 사이트이기 때문이다.
→ 쿠키를 심을 수 있는 건 web 과 같은 출처인 프론트 서버뿐이다.

쿼리스트링 노출이 걱정되지만, 이 URL 은 한 번 쓰이고 즉시 리다이렉트된다.
브라우저 히스토리에 남는 것은 `encodeURIComponent` 로 감싸 깨지지 않게 했다.

## 3. 구현

```
apps/api/src/
├── prisma/
│   ├── prisma.service.ts      # PrismaClient 연결/해제 라이프사이클
│   └── prisma.module.ts       # @Global — 어디서든 주입
├── user/
│   ├── user.service.ts        # upsertByGoogle / findById
│   └── user.module.ts
└── auth/
    ├── google.strategy.ts     # 구글 프로필 → GoogleProfile 변환
    ├── jwt.strategy.ts        # Bearer 헤더에서 토큰 검증
    ├── google-auth.guard.ts
    ├── jwt-auth.guard.ts
    ├── current-user.decorator.ts
    ├── auth.service.ts        # 로그인 처리 + 토큰 발급
    ├── auth.controller.ts
    └── auth.module.ts
```

### `as` 캐스팅 없이 해결한 것 2개

프로젝트 규칙(`api.md`)이 `as` 금지라 우회하지 않고 구조로 풀었다.

**① `@CurrentUser()` 의 타입**

Guard 마다 `request.user` 에 담기는 값이 다르다
(`JwtStrategy` → `AuthUser`, `GoogleStrategy` → `GoogleProfile`).
데코레이터가 `unknown` 을 반환하게 하고, **사용처에서 타입을 명시**한다.

```ts
async me(@CurrentUser() user: AuthUser)
async googleCallback(@CurrentUser() profile: GoogleProfile, ...)
```

**② `JwtModule` 의 `expiresIn`**

`expiresIn` 은 `"7d"` 같은 리터럴 타입(`StringValue`)을 요구해서
환경변수(`string`)를 그대로 넘기면 타입 에러가 난다.
`useFactory` 의 반환 타입을 `JwtModuleOptions` 로 선언해 해결했다.

### 전역 ValidationPipe

```ts
whitelist: true,              // DTO 에 없는 속성 제거
forbidNonWhitelisted: true,   // 모르는 속성이 오면 400
```

## 4. 성능 지표

| 항목 | 측정값 |
|---|---|
| 서버 부팅 | **532ms** |
| `/auth/me` 401 (DB 접근 없음) | **0.6~1.6ms** |
| `/auth/me` 200 (DB 조회 1회) | **226ms** |
| `/auth/google` 302 | 즉시 |
| `nest build` | 통과 |

`/auth/me` 200 의 226ms 는 **로컬 Mac → Neon Singapore 왕복**이 대부분이다.
api 를 Render Singapore 에 올리면 같은 리전이라 크게 줄어든다.

쿼리 수: `/auth/me` 는 `findUnique` 1회. N+1 없음.

## 5. 테스트

| 파일 | 내용 | 결과 |
|---|---|---|
| `src/auth/auth.service.spec.ts` | 토큰 발급, URL 인코딩 | 2 passed |
| `src/user/user.service.spec.ts` | upsert 조건, 404 | 3 passed |
| `src/app.controller.spec.ts` | 기존 | 1 passed |
| `test/auth.e2e-spec.ts` | 401 3종, 구글 리다이렉트 | 4 passed |
| `test/app.e2e-spec.ts` | 기존 | 1 passed |

**단위 6 + E2E 5 = 11 passed**

### 엣지케이스 커버

| 필수 항목 | 커버 |
|---|---|
| **권한 없음** | 토큰 없음 / 형식 틀린 토큰 / `Bearer` 접두사 없음 → 전부 401 |
| **빈 데이터** | 없는 유저 조회 → `NotFoundException` (404) |
| **에러 응답** | 구글 계정에 이메일 없음 → `UnauthorizedException` |

### 실제 요청 검증 (서버 띄워서)

| # | 요청 | 결과 |
|---|---|---|
| 1 | `/auth/me` 토큰 없음 | **401** ✅ |
| 2 | `/auth/me` 잘못된 토큰 | **401** ✅ |
| 3 | `/auth/google` | **302** → `accounts.google.com`, `scope=email profile` ✅ |
| 4 | `/auth/me` 유효한 토큰 | **200** `{"id":2,"email":"manual@test.com",...}` ✅ |

4번은 `AuthService.loginWithGoogle()` 로 실제 경로와 동일하게 토큰을 발급해 검증했다.
테스트 유저는 정리 완료.

## 6. Preview 파괴 테스트

⏸ **해당 없음** — api 가 아직 배포되지 않았다 (Render 미배포).
로컬에서 실제 요청으로 대체 검증했다 (위 5번 항목).

비로그인 접근 redirect 는 프론트 몫이므로 01b 에서 수행한다.

## 7. 남은 것

- **01b 프론트**: 로그인 페이지, `/auth/callback` 쿠키 심기, 비로그인 redirect
  - 구현 파일은 작성해뒀으나 기능 분리를 위해 01b 로 미뤘다
  - 작성 중 발견한 문제: 프록시(`/api/[...path]`)는 `fetch` 로 중계하므로
    OAuth 302 를 따라가버린다 → 로그인 시작은 프록시를 우회하는
    별도 라우트가 필요하다
- **Render(Singapore) 배포** → Vercel `API_URL` 설정
- Google Cloud Console 에 Render 콜백 URL 추가

# 트러블슈팅 기록

터진 문제마다 4줄로 기록한다. **증상 / 원인 / 해결 / 교훈**

작성 규칙
- 문제가 터진 그 시점에 바로 쓴다. 나중에 몰아 쓰면 원인이 복원되지 않는다
- "고쳤다"가 아니라 **왜 터졌는지**를 남긴다
- 교훈은 다음에 같은 실수를 막는 한 줄로 쓴다

---

## 2026-11-29 · Receipt.tsx 바코드 텍스트에 오타 문자 혼입

- **증상**: 영수증 하단 바코드 번호가 `MOOD-RECEIPT · 000186ㅠ`로 렌더링됨
- **원인**: JSX에 한글 자모 `ㅠ`가 그대로 하드코딩됨. 한글 입력 모드에서 오타가 커밋된 것으로 추정
- **해결**: `{receiptData.barcode}ㅠ` → `{receiptData.barcode}`
- **교훈**: 데이터 변수 바인딩 뒤에 리터럴을 붙이지 말 것. 표시 문자열은 전부 데이터 객체에서만 오게 하면 이런 오타가 구조적으로 불가능해진다

---
## 2026-11-29 · Next.js 보안 취약점으로 빌드 중단

- **증상**: `next build` 실행 시 `SecurityFatalError` 로 종료. 재시도하면 통과하지만 경고 계속
- **원인**: `next@16.4.3`이 published security advisory 영향 버전. Next 16.4.x부터 빌드 단계에서 취약 버전을 감지해 1회 중단시킨다
- **해결**: `next`·`eslint-config-next`를 16.4.6으로 올리고 `experimental.agentUpgrade: "security"` 설정 추가
- **교훈**: 배포 전에 `next build`를 한 번 돌려 경고를 확인할 것. 취약 버전이 공개 URL에 올라간 뒤에 고치면 그 사이 노출 구간이 생긴다

---

## 2026-11-29 · 취약점 31건의 출처가 쓰지도 않는 패키지였음

- **증상**: `pnpm audit` 결과 31건(high 8건). 대부분 `undici` 관련
- **원인**: 전부 `apps/api > @nestjs/mau > undici@6.20.1` 한 경로. `@nestjs/mau`는 NestJS CLI 스캐폴드가 넣은 Mau(배포 서비스) 도구인데 코드에서 전혀 import하지 않았고, 배포는 Render로 결정했으므로 불필요
- **해결**: `@nestjs/mau` 제거 + 딸려온 `deploy` 스크립트 제거 → **31건 → 1건**
- **교훈**: audit 결과는 건수보다 `Paths`를 먼저 볼 것. 의존성 트리의 한 뿌리에서 수십 건이 파생되므로, 뿌리가 실제로 쓰이는지 확인하면 대량 해결된다. 스캐폴드가 넣은 패키지는 쓰는지부터 점검할 것

---

## 2026-11-29 · zsh 글롭이 pnpm workspace 지정자를 삼킴

- **증상**: `pnpm add @mood-receipt/types@workspace:*` → `no matches found: @mood-receipt/types@workspace:*`
- **원인**: zsh가 `*`를 파일 글롭으로 해석. 매칭되는 파일이 없어 명령 자체가 실행되지 않았다. 의존성이 추가되지 않은 채 다음 단계로 넘어가 `TS2307: Cannot find module` 발생
- **해결**: 따옴표로 감싸기 → `pnpm add "@mood-receipt/types@workspace:*"`
- **교훈**: `*`, `?`, `[` 가 들어간 인자는 항상 따옴표로 감쌀 것. 특히 pnpm workspace 지정자(`workspace:*`)와 버전 범위(`^1.0`)

---

## 2026-11-29 · packages/types 빌드 산출물 없음 경고

- **증상**: `turbo build` 후 `WARNING no output files found for task @mood-receipt/types#build`
- **원인**: types 패키지는 `tsc --noEmit`(타입 검사만)이라 산출물이 없는데, 루트 `turbo.json`의 공통 `outputs`(`.next/**`, `dist/**`)를 상속받아 Turbo가 산출물을 기대했다
- **해결**: `turbo.json`에 `"@mood-receipt/types#build": { "outputs": [] }` 추가로 산출물 없음을 명시
- **교훈**: 타입 전용 패키지는 빌드 산출물이 없다는 걸 Turbo에 알려줘야 한다. 경고를 방치하면 캐시 동작이 불명확해진다

---
## 2026-11-29 · Prisma 5에 @@check 가 없어 0.5 단위 제약을 못 걸었음

- **증상**: 별점을 `Float` 로 두니 `4.23`, `-1`, `99` 가 전부 저장됨. `@@check` 를 스키마에 쓰려 했으나 Prisma 5가 지원하지 않음
- **원인**: Prisma는 CHECK 제약을 스키마 언어로 표현하지 못한다(5.x 기준). `prisma migrate` 가 생성하는 SQL에도 당연히 빠진다
- **해결**: `migrate dev --create-only` 로 SQL만 생성한 뒤, `migration.sql` 에 `ALTER TABLE ... ADD CONSTRAINT ... CHECK (rating*2 = FLOOR(rating*2))` 를 직접 추가하고 `migrate deploy`
- **교훈**: Prisma 스키마로 표현 못 하는 제약은 `--create-only` 로 SQL을 열어 직접 넣는다. 그리고 **실제 INSERT로 검증**할 것 — 제약을 추가했다고 적용됐다고 믿지 말 것

---

## 2026-11-29 · pg_constraint 조회에서 엉뚱한 제약이 잡혀 "없음"으로 오판

- **증상**: CHECK 제약을 추가했는데 `WHERE conname LIKE '%rating%'` 로 조회하니 `receipts_rating_not_null` 만 나와서 내 제약이 안 들어간 줄 알았다
- **원인**: Postgres는 NOT NULL도 제약으로 등록한다. `LIKE` 로 이름만 걸러서 첫 행만 보면 엉뚱한 걸 집는다
- **해결**: `WHERE conrelid = 'receipts'::regclass AND contype = 'c'` 로 테이블·종류를 명시해 조회 → `receipts_rating_step_check` 확인
- **교훈**: 제약 확인은 이름 패턴이 아니라 `contype` 으로 걸러라. 더 확실한 건 실제 값을 INSERT 해보는 것이고, 이번에도 그게 최종 근거가 됐다

---

## 2026-11-29 · prisma db execute 는 SELECT 결과를 출력하지 않음

- **증상**: `prisma db execute --stdin <<< "SELECT ..."` 가 `Script executed successfully.` 만 출력. 테이블 목록을 못 봄
- **원인**: `db execute` 는 **실행 전용** 명령이다. 결과셋을 반환하도록 설계돼 있지 않다
- **해결**: 확인이 필요한 쿼리는 Prisma Client 의 `$queryRaw` 를 쓰는 임시 스크립트(`node --env-file=.env`)로 실행
- **교훈**: `db execute` 는 DDL/마이그레이션용. 조회는 `$queryRaw` 나 `prisma studio` 를 쓸 것

---

## 2026-11-29 · Vitest 가 vitest.config.ts 를 CommonJS 로 읽어 경고

- **증상**: 테스트는 통과하지만 매번 경고 — `ESM syntax in a file loaded as CommonJS (vitest.config.ts)`
- **원인**: `apps/web/package.json` 에 `"type": "module"` 이 없어서 `.ts` 설정 파일이 CJS로 로드됨. Vite 의 `configLoader: 'native'` 가 기본이 되면 에러로 바뀔 예정
- **해결**: `vitest.config.ts` → `vitest.config.mts` 로 확장자 변경
- **교훈**: 모노레포에서 패키지별 `type` 설정이 다르면 설정 파일 확장자로 의도를 명시하는 게 안전하다. `apps/api` 는 `"type": "module"` 이 있어 문제가 없었다

---
## 2026-11-29 · Route Handler 테스트에서 plain Request 를 쓰니 nextUrl 이 undefined

- **증상**: 프록시 테스트 6개가 전부 `TypeError: Cannot read properties of undefined (reading 'search')`
- **원인**: 핸들러가 `request.nextUrl.search` 를 쓰는데 테스트 헬퍼가 웹 표준 `new Request()` 를 넘겼다. `nextUrl` 은 `NextRequest` 가 추가하는 속성이라 plain Request 에는 없다. `as never` 로 타입을 눌러놔서 컴파일 단계에서 안 걸렸다
- **해결**: 헬퍼를 `new NextRequest(url, { method, body })` 로 교체 → 7 passed
- **교훈**: Next 핸들러 테스트는 `NextRequest` 를 써야 한다. 그리고 **테스트에서 `as never`/`as any` 로 타입을 누르면 이런 불일치가 런타임까지 숨는다** — 타입 오류를 끄는 캐스팅은 실패 지점을 뒤로 미룬다

---

## 2026-11-29 · mkdir 을 heredoc 뒤에 둬서 테스트 파일이 안 만들어짐

- **증상**: 테스트를 작성했는데 실행하면 이전 테스트 3개만 돌았다. `no such file or directory: app/api/__tests__/route.test.ts`
- **원인**: 한 명령 안에서 `cat > app/api/__tests__/route.test.ts << EOF ... EOF` 를 먼저 쓰고 `mkdir -p` 를 뒤에 뒀다. 디렉터리가 없어 리다이렉션이 실패했고, 그 뒤 `pnpm test` 는 정상 종료해서 성공처럼 보였다
- **해결**: `mkdir -p` 를 먼저 실행한 뒤 파일 작성
- **교훈**: 파일 생성 전에 디렉터리를 만든다. 그리고 **"테스트가 통과했다"가 아니라 "몇 개가 통과했는지"를 확인할 것** — 테스트 수가 늘지 않았다면 새 파일이 수집되지 않은 것이다

---
## 2026-11-30 · 백엔드가 심은 쿠키가 프론트에 전달되지 않는 문제

- **증상**: 설계 단계에서 발견. api(`onrender.com`)가 `Set-Cookie` 로 JWT를 심어도 브라우저가 web(`vercel.app`) 요청에 그 쿠키를 첨부하지 않는다
- **원인**: 두 호스트는 서로 다른 사이트(cross-site)다. 쿠키는 발급한 도메인에만 전달된다. `SameSite=None` 을 쓰면 Safari·Brave가 차단한다
- **해결**: 백엔드는 토큰을 **쿼리스트링으로** 프론트에 넘기고(`/auth/callback?token=...`), web 과 같은 출처인 Next Route Handler 가 httpOnly 쿠키로 심는다
- **교훈**: 쿠키를 심을 수 있는 건 **브라우저가 보고 있는 출처와 같은 서버**뿐이다. 분리 배포에서는 "누가 쿠키를 심는가"를 먼저 정해야 한다

---

## 2026-11-30 · 프록시가 OAuth 리다이렉트를 삼킴

- **증상**: 로그인 버튼을 `/api/auth/google`(프록시 경유)로 두면 구글 동의 화면으로 이동하지 않는다
- **원인**: 프록시 Route Handler 는 `fetch` 로 중계한다. `fetch` 는 기본적으로 302를 **따라가서** 최종 HTML을 가져온다. 그래서 브라우저에게는 리다이렉트가 전달되지 않고 구글 페이지의 HTML 조각만 돌아온다
- **해결**: OAuth 시작은 프록시를 우회하는 별도 라우트(`/auth/google`)를 두고 `NextResponse.redirect()` 로 브라우저 자체를 백엔드로 보낸다
- **교훈**: 프록시는 **데이터(JSON) 중계**에 쓰는 것이다. 브라우저의 페이지 이동이 필요한 흐름(OAuth, 파일 다운로드)은 프록시에 태우면 안 된다

---

## 2026-11-30 · @nestjs/jwt 의 expiresIn 에 환경변수를 넣을 수 없음

- **증상**: `signOptions: { expiresIn: config.get<string>('JWT_EXPIRES_IN') }` → `Type 'string' is not assignable to type 'number | StringValue'`
- **원인**: `expiresIn` 은 `"7d"`, `"1h"` 같은 **리터럴 유니온 타입**(`StringValue`)을 요구한다. 환경변수는 그냥 `string` 이라 대입되지 않는다
- **해결**: `as` 캐스팅 대신 `useFactory` 의 반환 타입을 `JwtModuleOptions` 로 선언 → 컨텍스트 타입이 좁혀져 통과
- **교훈**: 리터럴 타입 요구에 `as` 를 쓰기 전에 **반환 타입 선언**으로 풀 수 있는지 본다. 타입을 누르는 대신 타입이 흐르게 하는 쪽이 안전하다

---

## 2026-11-30 · @CurrentUser() 데코레이터 하나로 두 종류 타입을 다룸

- **증상**: `request.user` 에 담기는 값이 Guard 마다 다르다 (`JwtStrategy` → `AuthUser`, `GoogleStrategy` → `GoogleProfile`). 데코레이터를 `AuthUser` 로 고정하니 구글 콜백에서 `as unknown as` 2단 캐스팅이 필요해졌다
- **원인**: Passport 의 `request.user` 는 전략마다 다른 타입이 들어오는 자리인데, 데코레이터는 하나다
- **해결**: 데코레이터 반환 타입을 `unknown` 으로 두고 **사용처 파라미터에서 타입을 명시**한다 → `me(@CurrentUser() user: AuthUser)`
- **교훈**: 여러 타입이 들어오는 자리를 한 타입으로 고정하면 호출처마다 캐스팅이 생긴다. 넓게 두고 **사용처에서 좁히는 쪽**이 캐스팅을 없앤다

---
## 2026-11-30 · instant = false 는 프리렌더를 끄지 않는다

- **증상**: 프로덕션 빌드에서 비로그인 `/notes` 접근이 리다이렉트 대신 HTTP 200 + 에러 화면(`<html id="__next_error__">`)을 반환. `next dev` 에서는 307 로 정상 동작
- **원인**: `cacheComponents: true` 가 라우트를 프리렌더하다 `cookies()` 를 만나 중단(postpone)하고, 그 상태에서 던져진 `redirect()` 가 리다이렉트가 아니라 에러로 처리됐다. 막으려고 넣은 `export const instant = false` 는 **프리렌더와 무관한 설정**이었다 — 공식 문서: *"This export does **not** disable prerendering. The route still prerenders if it can. It only disables instant-navigation validation."*
- **해결**: 문서가 지정한 패턴으로 교체. 세션 읽기 함수에 `'use cache: private'` 를 붙이고, 세션을 읽는 컴포넌트를 `<Suspense>` 안으로 분리했다. `instant` 는 제거. `/notes` 가 `◐`(Partial Prerender) 로 빌드되고 브라우저에서 리다이렉트가 동작한다
- **교훈**: 설정 이름만 보고 역할을 추측했다(`instant` → "즉시 렌더" → "프리렌더"로 오독). 같은 설정으로 두 번 실패한 뒤에야 문서를 읽었다. **처음 막혔을 때 문서를 먼저 읽으면 한 번에 끝난다**

---

## 2026-11-30 · 이 버그는 dev 에서 보이지 않는다

- **증상**: 위 리다이렉트 버그가 `next dev` 에서는 재현되지 않는다. 단위 테스트 26개도 전부 통과했다
- **원인**: `cacheComponents` 의 프리렌더는 프로덕션 빌드에서만 수행된다. dev 는 매 요청 렌더하므로 `redirect()` 가 정상 동작한다. 단위 테스트는 함수를 직접 호출하므로 Next 의 렌더 파이프라인을 타지 않는다
- **해결**: `playwright.config.ts` 의 `webServer.command` 를 `pnpm dev` → `pnpm build && pnpm start` 로 바꿨다. E2E 5개를 프로덕션 빌드에 대해 돌린다
- **교훈**: "테스트 통과 + dev 정상"으로 완료를 판단할 수 없다. 프레임워크의 빌드 타임 최적화가 걸린 기능은 **반드시 프로덕션 빌드로 확인**해야 한다. CLAUDE.md 의 "localhost 는 지연이 0ms 라 문제가 안 보인다"와 같은 종류의 함정이다

---

## 2026-11-30 · 프록시가 OAuth 302 를 삼킨다 (재확인)

- **증상**: 로그인 버튼이 `/api/auth/google`(프록시 경유)이면 구글 동의 화면으로 이동하지 않는다. 실측: 프록시 경로는 HTTP 200(리다이렉트 없음), 전용 라우트는 302
- **원인**: 프록시 Route Handler 는 `fetch` 로 중계하고, `fetch` 는 302 를 **서버가** 따라간다. 브라우저에게는 리다이렉트가 전달되지 않는다
- **해결**: `/auth/google` 전용 라우트에서 `NextResponse.redirect()` 로 브라우저 자체를 백엔드로 보낸다. 302 를 두 번 따라가 구글 로그인 화면 도달을 확인했다 (`scope=email+profile`, `redirect_uri` 정상)
- **교훈**: 01a 에서 "예상"으로 적었던 것을 실측으로 확정했다. 프록시는 **JSON 중계** 전용이다. 브라우저의 페이지 이동이 필요한 흐름(OAuth, 파일 다운로드)은 태우지 않는다

---

## 2026-11-30 · Route Handler 의 응답이 빌드 시점에 굳는다

- **증상**: `/auth/google` 의 302 응답이 `.next/server/app/auth/google.meta` 에 캐시되고, `Location` 헤더에 **빌드 당시의 `API_URL` 값이 박혔다**. 환경변수를 바꿔도 반영되지 않는다
- **원인**: `cacheComponents` 는 Route Handler 의 응답까지 프리렌더한다. 막으려 한 `export const dynamic = "force-dynamic"` 은 빌드가 거부한다 — *"Route segment config `dynamic` is not compatible with `nextConfig.cacheComponents`"* (16.0.0 에서 제거됨)
- **해결**: 핸들러 첫 줄에 `await connection()`. 요청 시점에만 실행되고, `google.meta` 가 생성되지 않는 것으로 확인했다
- **교훈**: Next 16 에서 "동적"은 설정 export 가 아니라 **런타임 API 호출**로 표현한다. 라우트 테이블의 `ƒ`/`○` 표시만 믿지 말고 **빌드 산출물 파일을 직접 확인**해야 한다

---

## 2026-11-30 · .env 를 잘못 넣어 빌드 산출물에 DB 비밀번호가 박혔다

- **증상**: 위 `google.meta` 를 열어보니 `Location` 에 Neon 접속 문자열(비밀번호 포함) 전체가 들어 있었다
- **원인**: `apps/web/.env.local` 의 `API_URL` 에 백엔드 주소가 아니라 `DATABASE_URL` 값이 들어가 있었다. Neon 연결 문자열을 api/web 양쪽 `.env` 에 붙여넣은 것
- **해결**: `API_URL=http://localhost:4000` 으로 수정, `.next` 삭제, 산출물 전체를 `grep neondb_owner` 로 재검사. git 은 `.env*`·`.next/` 가 모두 ignore 되어 유출 없음(`git log -S'npg_'` 도 공백)
- **교훈**: `.env` 값은 **이름이 맞는지뿐 아니라 내용의 종류가 맞는지** 봐야 한다. 그리고 환경변수를 응답에 쓰는 라우트는 값이 산출물에 박힐 수 있으니, 설정 실수가 곧 자격증명 유출이 된다. 보고 시 값을 마스킹해 출력할 것

---

## 2026-11-30 · 포트가 안 비었는데 "서버 띄웠다"고 판단했다

- **증상**: 새로 만든 `/auth/callback`, `/auth/logout` 이 404. 빌드 산출물에는 존재
- **원인**: 이전 단계에서 띄운 서버가 3100 을 점유한 채 살아 있었다. 새 서버는 `EADDRINUSE` 로 즉사했고 요청은 전부 **낡은 빌드**로 갔다. 앞서 `pkill` 후 종료를 확인하지 않고 "종료"라고 보고한 것이 원인
- **해결**: `lsof -tiTCP:3100` 으로 PID 확인 → `kill -9` → 해제를 재확인한 뒤 재시작
- **교훈**: 프로세스 시작·종료는 **명령 성공이 아니라 상태로 확인**한다. 404 를 보면 코드를 의심하기 전에 "지금 응답하는 서버가 내가 띄운 그 서버인가"를 먼저 본다

---

## 2026-11-30 · server-only 가 테스트 환경에서 에러를 던진다

- **증상**: `import "server-only"` 를 추가하자 Vitest 가 스위트 로드 자체에 실패. 설치 후에도 `index.js:1 throw new Error(...)`
- **원인**: `server-only` 은 `exports` 에 `react-server` 조건이 있을 때만 빈 모듈(`empty.js`)로 해석되고, 그 외에는 **의도적으로 에러를 던지는** 마커 패키지다. Vitest 는 그 조건을 주지 않는다
- **해결**: 해당 테스트 파일에서만 `vi.mock("server-only", () => ({}))`. 처음엔 `vitest.config.mts` 의 `resolve.conditions` 에 `react-server` 를 넣었는데 **다른 테스트 1개가 추가로 깨져서**(1 실패 → 2 실패) 되돌렸다
- **교훈**: 전역 설정으로 한 파일의 문제를 풀면 범위가 넓어 다른 것이 깨진다. 국소 해결을 먼저 시도한다. 그리고 수정 후 **실패 수가 줄었는지** 확인해야 한다 — 늘었는데 모르고 넘어갈 수 있다

---
## 2026-12-01 · Render 에서 PORT 환경변수를 직접 지정하면 배포가 실패한다

- **증상**: 로컬 `.env` 를 그대로 복사해 Render 환경변수에 넣었더니 서비스가 뜨지 않음
- **원인**: Render 는 컨테이너에 포트를 **주입한다**. `PORT=4000` 을 직접 박으면 Render 가 열어둔 포트와 달라서 헬스체크가 서비스를 찾지 못한다
- **해결**: Render 환경변수에서 `PORT` 를 삭제. 코드는 `process.env.PORT ?? 4000` 이라 주입값을 그대로 쓴다
- **교훈**: 로컬 `.env` 는 그대로 옮기는 게 아니다. **플랫폼이 주는 값(PORT)과 주소값(콜백·WEB_URL)은 항상 다시 쓴다**

---

## 2026-12-01 · .env 의 따옴표가 값에 포함되어 들어간다

- **증상**: `.env` 에 `WEB_URL="http://..."` 처럼 쓰여 있는 줄을 그대로 복사해 대시보드에 붙임
- **원인**: dotenv 는 따옴표를 구분자로 벗겨내지만, 대시보드 입력창은 **문자 그대로** 저장한다. 값이 `"http://...` 가 되어 주소가 깨진다
- **해결**: 따옴표를 뺀 값을 넣는다. `sed -E 's/="?([^"]*)"?$/=\1/'` 로 뽑으면 확실하다
- **교훈**: `.env` 파일 문법과 대시보드 입력값은 같지 않다. 복사할 땐 **파일 줄이 아니라 파싱된 값**을 옮긴다

---

## 2026-12-01 · OAuth 콜백 주소가 두 번 붙어 Google 이 요청을 차단한다

- **증상**: 배포 후 구글 로그인 누르면 "액세스 차단됨: 이 앱의 요청이 잘못되었습니다"
- **원인**: `GOOGLE_CALLBACK_URL` 을 수정할 때 기존 값을 지우지 않고 뒤에 붙여서 `.../auth/google/callback/auth/google/callback` 이 됐다. Google 에 등록되지 않은 주소라 거부
- **해결**: 값을 전부 지우고 다시 입력. 브라우저 에러 화면만으로는 알 수 없어서 `curl -D - https://<api>/auth/google` 로 `location` 헤더를 직접 읽어 중복을 찾았다
- **교훈**: OAuth 에러 화면은 원인을 말해주지 않는다. **302 의 `location` 을 직접 보면 1초에 끝난다.** 리다이렉트를 따라가지 않는 게 핵심(`-o /dev/null -D -`)

---

## 2026-12-01 · Render 리전은 생성 후 변경할 수 없다

- **증상**: Ohio 로 서비스를 만든 뒤 Singapore(Neon DB 위치)로 바꾸려 했으나 Settings 에 변경 수단이 없었다. "Deploy in a new region" 은 새 서비스를 만드는 것
- **원인**: Render 의 리전은 서비스 생성 시점에 고정된다
- **해결**: 트래픽이 적은 개인 프로젝트라 Ohio 유지로 결정. DB 왕복이 느려지지만 체감 수준이 아니라고 판단
- **교훈**: 배포 안내서를 쓸 때 **되돌릴 수 없는 항목(리전·서비스명)은 표 안에 묻지 말고 따로 경고한다.** 나머지는 나중에 고칠 수 있으니 비중이 다르다

---
## 2026-12-01 · 프로토타입 치환 앵커가 두 곳에 있어 코드가 두 번 삽입됐다

- **증상**: 프로토타입에 스낵바·캘린더를 추가한 뒤 캘린더가 아예 안 눌림. 파일이 619줄로 불고 `paintCal` 이 2개가 됐다
- **원인**: `python3 .replace()` 로 쓴 앵커 주석 `/* ---------- 스낵바 ---------- */` 이 **CSS 와 JS 양쪽에** 있었다. `replace()` 는 기본이 전체 치환이라 블록이 두 번 들어가고, 뒤 정의가 앞 정의를 덮어 이벤트 바인딩이 끊겼다
- **해결**: 파일을 처음부터 다시 쓰고 스크립트 전체를 IIFE 로 감쌌다
- **교훈**: 문자열 치환 전에 **앵커가 1개인지 먼저 센다**(`grep -c`). 앵커는 주석처럼 중복되기 쉬운 문자열을 쓰지 않는다

---

## 2026-12-01 · 반각 별 글리프(⯪)가 폰트에 없어 별점 줄이 흔들렸다

- **증상**: 반 칸 별을 `⯪`(U+2BEA)로 그렸더니 별 5개의 가로폭이 입력마다 달라지며 줄이 밀림
- **원인**: 이 문자는 대부분의 시스템 폰트에 없다. 폰트 폴백으로 대체 글리프가 쓰이는데 **그 글리프의 advance width 가 `★` 와 달라서** 전체 폭이 바뀐다
- **해결**: 글리프를 섞지 않고 `★★★★★` 한 줄을 깔고 그 위에 같은 줄을 `width: %` 로 잘라 겹쳤다. 폭은 항상 별 5개 기준으로 고정된다
- **교훈**: 레이아웃 치수를 **글리프 유무에 맡기지 않는다.** 흔치 않은 유니코드로 UI 를 그리면 폰트가 바뀔 때 깨진다

---

## 2026-12-01 · Playwright 가 남의 서버를 테스트해서 12개가 깨졌다

- **증상**: E2E 12개 실패. 화면이 전혀 다른 내용을 그리고 있었다
- **원인**: `reuseExistingServer: true` 는 3000 포트가 **열려 있으면 그게 무엇이든 재사용한다.** 그 포트에는 다른 프로젝트(`nest-study/dist/main`)가 떠 있었다. 빌드도 테스트도 정상이고 대상만 틀렸다
- **해결**: 3000 을 비우고 재실행 → 5개 실패로 줄었고, 남은 5개는 01b 가 `/notes` 에 인증을 붙인 뒤 갱신되지 않은 **진짜 깨진 테스트**였다
- **교훈**: E2E 가 떼로 깨지면 코드보다 **대상을 먼저 의심한다.** 포트 점유 확인(`lsof -ti:3000`)이 디버깅의 1단계다

---

## 2026-12-01 · 영수증을 뷰포트에 맞춰 키웠더니 두 배로 커졌다

- **증상**: 화면이 넓어질 때 영수증이 의도보다 훨씬 크게 자라고, 브레이크포인트마다 크기가 튀었다
- **원인**: 내부 치수를 `em` 으로 잡아 컨테이너 `font-size` 하나로 전체가 비례하는 구조인데, `font-size` **와** `max-w` 를 둘 다 브레이크포인트별로 키웠다. 배율이 두 번 곱해졌다
- **해결**: `max-w` 를 `20em` 으로 고정해 `font-size` 만 배율을 담당하게 했다. 최종적으로는 영수증을 336px 고정폭으로 두고 남는 폭은 옆 가이드가 채운다
- **교훈**: `em` 기반 비례 레이아웃에서 **배율 손잡이는 하나만 둔다.** 영수증 크기가 뷰포트에 따라 달라지면 모바일과 데스크톱의 스크롤 동작이 갈려 "하나로 정해야 한다"는 문제로 돌아온다

---

## 2026-12-05 · 단위 테스트는 통과하는데 브라우저에서 토글이 안 먹었다

- **증상**: 공개 여부 토글이 Playwright 에서 `checked=true` 가 되는데 화면 문구와 스위치는 꺼진 상태 그대로였다. 단위 테스트 6개는 전부 통과
- **원인**: 테스트 스크립트가 `127.0.0.1` 로 접속했는데 Next dev 는 그 호스트를 막는다(`Blocked cross-origin request to /_next/hmr`). React 가 하이드레이션되지 않아 정적 HTML 이었고, 네이티브 체크박스만 토글된 것이다. 앱 버그가 아니었다
- **해결**: `localhost` 로 바꾸니 정상 동작. jsdom 은 레이아웃이 없어 `fireEvent.click` 이 React 합성 이벤트를 직접 때리므로 이 차이가 드러나지 않았다
- **교훈**: 브라우저에서만 깨지면 **앱 코드보다 서버 로그를 먼저 본다.** 경고가 이미 원인을 적어두고 있었다. `localhost` 와 `127.0.0.1` 은 Next dev 에게 다른 호스트다

---

## 2026-12-05 · 테스트가 틀린 이유로 통과하고 있었다

- **증상**: "긴 제목·감상이 잘리지 않는다" 테스트가 통과했지만, 실제로는 감상 쪽을 전혀 검증하지 않고 있었다
- **원인**: 제목과 감상에 같은 200자 문자열을 넣고 `getByText(long)` 하나로 확인했다. 감상은 `reviewQuote` 가 따옴표를 붙여 202자가 되므로 매칭되지 않았고, 제목만 맞아 통과했다. 두 곳이 매칭됐다면 `getByText` 가 오히려 에러를 냈을 텐데 그것도 안 났다
- **해결**: 문자열을 분리하고, 제목을 일부러 `slice(0,20)` 으로 깨뜨려 테스트가 **실패하는지** 확인한 뒤 되돌렸다
- **교훈**: 새 테스트는 통과를 보고 끝내지 말고 **일부러 깨뜨려 빨간불을 한 번 본다.** 통과만으로는 검증하고 있다는 증거가 못 된다

---

## 2026-12-06 · E2E 가 실행마다 다른 테스트에서 터졌다

- **증상**: 전체 E2E 23개 중 1개가 실패하는데, 실행할 때마다 실패하는 테스트가 달라졌다. 단독 실행하면 전부 통과
- **원인**: `page.goto()` 뒤 `response.text()` 로 HTML 을 읽는 테스트들이다. 비로그인 접근이라 로그인 리다이렉트가 일어나고, 그 전에 본문을 못 읽으면 `No resource with given identifier found` 가 난다. 병렬 실행으로 느려질 때만 터지므로 부하에 따라 대상이 바뀐다
- **해결**: 이번에 추가한 테스트는 `request.get(url, { maxRedirects: 0 })` 로 바꿨다. 네비게이션이 없으니 본문이 버려지지 않는다 (520ms → 24ms)
- **교훈**: 리다이렉트되는 페이지의 HTML 을 검사할 때 `page.goto` 를 쓰지 않는다. 기존 테스트 2개(`auth.spec.ts:42`, `new-receipt.spec.ts:33`)에 같은 문제가 남아 있다

---

## 2026-12-06 · 커밋 중에 파일을 고쳐 커밋이 두 개로 갈라졌다

- **증상**: 같은 메시지(`feat: 영수증 목록 모델`)로 커밋이 2개 생기고, 두 번째에 커밋 대상이 아닌 프로토타입 폴더 241줄이 딸려 들어갔다
- **원인**: 1단위 보고를 한 뒤 Claude 가 승인을 기다리지 않고 `_model.ts` 를 두 번 더 수정하고 다음 단위 파일까지 만들었다. Mogeum 이 `git add` 하는 동안 파일이 움직여 한 번에 담기지 않았고, 그 틈에 미추적 상태였던 `프로토타입/` 이 같이 들어갔다
- **해결**: `git reset --soft` 로 두 커밋을 풀고 모델 파일만 다시 커밋했다. 프로토타입은 확인이 끝났으므로 삭제했다 (커밋도 `.gitignore` 도 하지 않는다)
- **교훈**: 보고는 중간 출력이 아니라 **멈춤이다.** 승인 전에는 파일을 만들지도 고치지도 않는다. 특히 "커밋 중" 이라는 말이 나오면 모든 파일 작업을 즉시 멈춘다

---

## 2026-12-06 · updateMany 에 connect 를 넘겨 500 이 났다

- **증상**: `PATCH /receipts/:id` 로 카테고리를 바꾸면 500. 다른 필드 수정은 정상
- **원인**: `data.category = { connect: { id } }` 로 썼다. **`updateMany` 는 중첩 쓰기를 받지 않는다** — 단순 컬럼만 바꾼다. tsc 가 못 잡은 건 내가 `data` 에 `ReceiptUpdateInput`(넓은 타입)을 붙여서다. `updateMany` 가 요구하는 건 더 좁은 `ReceiptUpdateManyMutationInput` 이라, 넓은 타입을 넘기자 컴파일은 통과하고 런타임에 `PrismaClientValidationError` 가 났다
- **해결**: `data.categoryId = dto.categoryId`. `categoryId` 는 그냥 외래키 컬럼이라 연결 문법이 애초에 필요 없었다
- **교훈**: 처음 쓰는 함수는 **무엇을 받는지 타입으로 먼저 확인한다.** "update 와 비슷하겠지" 로 넘기지 않는다. 타입 변수를 넓게 선언하면 컴파일러의 방어를 스스로 꺼버린다

---

## 2026-12-06 · 빈 본문으로 수정하면 404 가 났다

- **증상**: `PATCH /receipts/:id` 에 `{}` 를 보내면 내 영수증이 멀쩡히 있는데도 404
- **원인**: `updateMany` 는 바꿀 데이터가 없으면 `count: 0` 을 준다. 내 코드는 `count === 0` 을 "없거나 남의 것" 으로만 읽어 404 를 던졌다. **바뀐 행이 0 인 이유가 두 가지인데 하나로 뭉갰다**
- **해결**: `data` 가 비면 쓰지 않고 `findOneMine` 으로 현재 값만 돌려준다. 쿼리도 1회로 줄어든다(155.9ms, 상세와 동일)
- **교훈**: `count: 0` 같은 **집계 결과는 원인을 구분하지 못한다.** 0 이 나올 수 있는 경로가 여럿이면 분기 전에 하나씩 지워낸다. 바뀐 게 없는데 저장을 누르는 것을 막는 건 프론트 몫이고, 백엔드는 와도 깨지지 않으면 된다

---

## 2026-12-06 · describe.skipIf 가 항상 건너뛰었다

- **증상**: 실제 API 통합 테스트 10개가 서버가 떠 있는데도 전부 skip
- **원인**: `beforeAll` 에서 서버 생존 여부(`up`)를 세팅하고 `describe.skipIf(!up)` 으로 걸었다. **`skipIf` 는 파일을 읽는 시점에 평가되고 `beforeAll` 은 그보다 늦게 돈다.** 평가 시점에 `up` 은 언제나 초기값 `false` 였다
- **해결**: 톱레벨 `await` 로 먼저 서버에 물어본 뒤 그 결과를 `skipIf` 에 넘겼다. 서버를 꺼서 실제로 skip 되는 것까지 확인했다
- **교훈**: 테스트가 **전부 통과도 전부 실패도 아닌 "전부 skip"** 이면 조건식의 평가 시점을 의심한다. 조건부 실행은 켜질 때와 꺼질 때를 모두 확인해야 한다

---

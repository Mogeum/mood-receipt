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

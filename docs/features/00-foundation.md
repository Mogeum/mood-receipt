# 00. 기반 세팅 (DB · 공유 타입 · 테스트 환경)

> 2026-11-29 · 기능이 아니라 토대

## 1. 요구사항

기능 01(구글 로그인)에 들어가기 전 토대를 만든다.
Prisma 스키마, 공유 타입, 테스트 환경(Vitest + Playwright).

## 2. 의사결정

| 결정 사항 | 선택지 | 선택 | 이유 |
|---|---|---|---|
| `User.id` / `Receipt.id` | Int autoincrement / cuid | **Int autoincrement** | 짧고 다루기 쉽다. 아래 "열거 위험" 참고 |
| 공개 제어 | `isPublic` / 별도 shareId | **`isPublic` 플래그만** | 구조가 단순. 필요해지면 컬럼 추가는 마이그레이션 1회 |
| Category | enum / 테이블 | **테이블** | 카테고리가 늘어날 수 있다. enum 은 늘릴 때마다 마이그레이션 |
| 별점 타입 | Int 0~10 / Float | **Float** | `4.5` 를 그대로 다루는 쪽이 직관적 |
| 별점 검증 | API 만 / API + DB CHECK | **둘 다** | API 검증만으로는 DB 직접 조작 시 뚫린다 |
| 스키마 범위 | User 만 / 전체 | **전체 (User·Category·Receipt)** | 마이그레이션 1회로 끝남 |

### 알고 넘어가는 것 — 공개 영수증 열거 위험

`Receipt.id` 가 순차이고 `/receipt/:id` 가 비로그인 열람 가능이므로,
`1..N` 을 순회하면 **공개된 영수증 전체를 수집할 수 있다.**

| | |
|---|---|
| 막아주는 것 | `isPublic: false` 는 404. 비공개 기록은 안전하다 |
| 막지 못하는 것 | 공개한 것끼리의 열거 |
| 판단 | 공개는 사용자가 명시적으로 켜는 동작이고, 내용은 한 줄 감상이라 피해가 제한적 |
| 바뀌면 | v2 의 "전체 노트 공개 프로필" 이 생기면 `shareId` 분리를 재검토한다 |

## 3. 구현

### Prisma 스키마 — `apps/api/prisma/schema.prisma`

```
users       id · email · name · avatarUrl · googleId
categories  id · slug · name · order
receipts    id · title · viewedAt · place · rating · review
            imageUrl · isPublic · userId · categoryId
```

- `slug` 를 둔 이유: 프론트에서 카테고리별 분기(색·아이콘)를 할 때
  한글 `name` 이나 숫자 `id` 로 하면 깨지기 쉽다. `slug` 는 고정값
- `viewedAt` 은 `@db.Date` — 감상일에 시각은 불필요
- `onDelete: Cascade` (user→receipts) / `Restrict` (category→receipts)
  카테고리는 사용 중이면 삭제를 막는다
- 인덱스 `[userId, viewedAt DESC]` — 내 노트 목록 쿼리에 맞춤

### 별점 CHECK 제약 — 마이그레이션 SQL에 직접 추가

Prisma 5는 `@@check` 를 지원하지 않아 마이그레이션 SQL에 직접 넣었다.

```sql
ALTER TABLE "receipts" ADD CONSTRAINT "receipts_rating_step_check"
  CHECK ("rating" >= 0 AND "rating" <= 5
         AND ("rating" * 2) = FLOOR("rating" * 2));
```

`rating * 2` 가 정수여야 0.5 단위다.

### 공유 타입 — `packages/types/src/index.ts`

`Category` · `User` · `Receipt` · `CreateReceiptBody` · `UpdateReceiptBody`,
그리고 `isValidRating()` — DB CHECK 와 같은 규칙을 코드에서도 쓴다.

날짜는 JSON 직렬화 결과인 `string` 으로 둔다 (Prisma 의 `Date` 가 아님).

### 카테고리 시드 — `apps/api/prisma/seed.ts`

`upsert` 로 4개(영화·전시·책·공연). 재실행해도 중복되지 않는다.

### 테스트 환경

| 파일 | 역할 |
|---|---|
| `apps/web/vitest.config.mts` | jsdom + React. `e2e/` 는 제외 |
| `apps/web/app/api/[...path]/route.ts` | 쿠키 → Bearer 프록시 |
| `apps/web/app/_libs/http-client/` | axios, baseURL `/api`, 401 → /login |
| `apps/web/app/providers.tsx` | TanStack Query Provider |
| `apps/web/vitest.setup.ts` | jest-dom matcher |
| `apps/web/playwright.config.ts` | `BASE_URL` 로 로컬/배포본 전환 |

`playwright.config.ts` 는 `BASE_URL` 이 있으면 dev 서버를 띄우지 않는다.
→ 배포본 파괴 테스트: `BASE_URL=https://... pnpm test:e2e`

## 4. 성능 지표

| 항목 | 측정값 |
|---|---|
| Neon 쿼리 왕복 (Singapore, pooled) | 75~194ms, **평균 111ms** |
| 마이그레이션 적용 | 성공 |
| `turbo build` (web+api+types) | 3 successful, 7.2s |
| 단위 테스트 | types 14 + web 10 + api 1 = **25 passed** |
| E2E (배포본) | **5 passed**, 4.5s |
| Slow 3G 렌더 완료 | **1672ms** |

> ⚠️ 평균 111ms는 로컬 Mac → Singapore 왕복이다.
> api 를 Render **Singapore** 에 올리면 같은 리전이라 10ms 이하로 떨어진다.
> **Render 리전을 Singapore 로 선택해야 한다.**

## 5. 테스트

### 작성한 테스트

| 파일 | 내용 | 결과 |
|---|---|---|
| `packages/types/src/index.test.ts` | `isValidRating` 14케이스 | 14 passed |
| `apps/web/app/components/__tests__/Receipt.test.tsx` | 렌더·바코드 오타·alt | 3 passed |
| `apps/web/app/api/__tests__/route.test.ts` | 프록시 7케이스 | 7 passed |
| `apps/web/e2e/smoke.spec.ts` | 렌더 / 새로고침 연타 / 404 / 콘솔에러 | 4 passed |
| `apps/web/e2e/network.slow.spec.ts` | CDP 로 Slow 3G 흉내 | 1 passed |

### 엣지케이스 커버

| 필수 항목 | 커버 |
|---|---|
| **에러 응답** | 백엔드 다운 → 502 / `API_URL` 누락 → 500 / 미구현 경로 404 |
| **빈 데이터** | 204 No Content 를 body 파싱 없이 중계 |
| **권한 없음** | 쿠키 없으면 Authorization 헤더 미첨부, 백엔드 401 그대로 중계 |

프록시가 토대이므로 세 엣지케이스를 모두 여기서 커버했다.
도메인 데이터(빈 목록 UI 등)는 해당 기능에서 추가한다.

### DB 제약 실측

실제 INSERT 로 확인했다.

| rating | 결과 |
|---|---|
| 0, 5, 4.5 | 저장됨 ✅ |
| 4.23 | 거부 ✅ (0.5 단위 아님) |
| 5.5, -1 | 거부 ✅ (범위 밖) |

## 6. Preview 파괴 테스트

배포본(`https://mood-receipt-dun.vercel.app`)에 실제로 실행했다.

```
BASE_URL=https://mood-receipt-dun.vercel.app pnpm test:e2e
```

| 항목 | 결과 |
|---|---|
| 영수증 렌더 | ✅ 892ms |
| **새로고침 10회 연타** | ✅ 1.2s — 깜빡임·빈 화면 없음 |
| **Slow 3G** (RTT 400ms / 500kbps) | ✅ **1672ms** 에 렌더 완료 |
| 미구현 경로 404 | ✅ `/login`, `/new`, `/receipt/999` |
| 콘솔 에러 | ✅ 0건 |
| 비로그인 직접 접근 | ⏸ 인증 미구현 — 기능 01에서 |

**5 passed (4.5s)**

`playwright.config.ts` 가 `BASE_URL` 유무로 로컬/배포본을 전환하므로,
앞으로 기능마다 같은 명령으로 파괴 테스트를 돌릴 수 있다.

## 7. 남은 것

- Vercel 환경변수 `API_URL` — api 배포 후 설정 필요
- `app/notes` 를 도메인 폴더 구조(`_api.ts`/`_hooks.ts`/`_model.ts`)로 — 기능 03
- Render(**Singapore**) + Neon 연결
- `Receipt.tsx` 가 데이터 하드코딩 → 기능 02에서 props 전환

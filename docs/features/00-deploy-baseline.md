# 00. 배포 파이프라인 (기반)

> 2026-11-29 · Vercel Hobby · https://mood-receipt-dun.vercel.app

기능이 아니라 토대이므로 보고서 양식을 일부만 채운다.

## 1. 요구사항

비용 0원으로 web을 배포하고, 파괴 테스트의 기준 URL을 확보한다.

## 2. 의사결정

| 결정 사항 | 선택지 | 선택 | 이유 |
|---|---|---|---|
| api 호스팅 | Railway / Render / Vercel Functions | **Render Free** | Railway 무료 티어 폐지. Vercel 서버리스는 NestJS 콜드스타트·커넥션풀 문제 |
| DB | Railway PG / Supabase / Neon | **Neon Free** | 0.5GB 무료, Prisma 호환 양호 |
| JWT 저장 | localStorage / httpOnly 쿠키 | **httpOnly 쿠키** | XSS에 토큰 노출 방지 |
| 쿠키 도메인 문제 | 도메인 구매 / SameSite=None / 동일출처 프록시 | **동일출처 프록시 (A-3)** | 비용 0원 + Safari·Brave에서 동작. 아래 참고 |
| vercel.json | 작성 / 미작성 | **미작성** | Vercel이 Turborepo·pnpm 자동 인식. 수동 설정은 빌드 캐시 최적화와 충돌 |

### 쿠키 도메인 문제

`*.vercel.app`과 `*.onrender.com`은 Public Suffix List에 등록돼 있어
브라우저가 **강제로 다른 사이트(cross-site)로 취급**한다 → `SameSite=Lax` 불가.

해결: Next.js Route Handler를 동일 출처 프록시로 둔다.

```
브라우저 ──→ /api/receipts          (동일 출처, 쿠키 자동 첨부)
              ↓ app/api/[...path]/route.ts
              ↓ 쿠키에서 토큰 꺼내 Bearer 헤더로 변환
           API_URL/receipts + Authorization: Bearer ...
```

부수 효과: 백엔드는 쿠키를 모르고 표준 `Authorization` 헤더만 처리한다.
커스텀 도메인을 구매하면 프록시를 제거할 수 있다.

## 3. 구현

Vercel 대시보드 설정만으로 완료. 코드 변경 없음.

| 설정 | 값 |
|---|---|
| Root Directory | `apps/web` |
| Include files outside root | ON (필수 — 루트 lockfile·packages/types 접근) |
| Framework | Next.js (자동) |
| Build / Install Command | 자동 |
| 환경변수 | 없음 (api 미배포) |

## 4. 성능 지표 (베이스라인)

| 항목 | `/` | `/notes` |
|---|---|---|
| HTTP | 200 | 200 |
| TTFB | 0.076s | 0.470s (cold) |
| 문서 크기 | 12.1 KB | 15.7 KB |
| 렌더 방식 | Static prerender | Static prerender |

빌드 결과: 라우트 3개 (`/`, `/_not-found`, `/notes`) 전부 Static.
`x-vercel-cache: HIT` — 엣지 캐시 동작 확인.

> 기능 01 이후 비교 기준으로 사용한다.

## 5. 테스트

없음. 테스트 환경(Vitest/Playwright)은 기능 00에서 세팅한다.
`apps/api`에는 Vitest가 이미 설정돼 있다.

## 6. Preview 파괴 테스트

| 항목 | 결과 |
|---|---|
| 새로고침 연타 (20회 연속) | ✅ 전부 200, 실패 0 |
| 느린 연결 (10KB/s) | ✅ 1.53s 완료 |
| 비로그인 직접 접근 | ⏸ 보류 — 인증이 아직 없음 (기능 01에서 수행) |
| 미구현 경로 404 | ✅ `/login`, `/new`, `/receipt/999` → 404 |

브라우저 기반 테스트(화면 깜빡임, Slow 3G 체감, LCP)는 Playwright 세팅 후 수행한다.

## 7. 남은 것 / 발견된 문제

- ⚠️ **Next.js 보안 취약점** — `next@16.4.3`이 알려진 취약점 영향. 빌드 시 경고 발생.
  `next upgrade --agent=security` 필요. **미해결**
- `packages/types`에 build 스크립트 없음 → 지금은 web이 의존하지 않아 무해하지만,
  기능 00에서 타입을 쓰기 시작하면 빌드 실패 가능
- api·DB 미배포 (Render·Neon)
- Playwright, TanStack Query, axios 미설치
- `Receipt.tsx`가 `app/components/`에 있음 → `app/_libs/components/`로 이동 예정

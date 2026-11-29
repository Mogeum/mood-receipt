# 백엔드 개발 가이드

## 협업 방식

이 영역은 **Claude가 구현**한다. Mogeum은 요구사항과 방향을 정한다.
기능 단위로 진행하고, 기능이 끝나면 성능 지표·테스트·파괴 테스트·트러블슈팅 메모를 보고한다.
문제가 생기면 즉시 보고한다.

---

## 담당 영역

```
apps/api/
  src/
    main.ts
    app.module.ts
    auth/           # Google OAuth + JWT
    receipt/        # 영수증 CRUD
    user/           # 유저 정보

packages/types/
  src/index.ts      # 공유 타입 (프론트와 공유)
```

---

## 기술 스택

| 항목   | 기술                            |
| ------ | ------------------------------- |
| 프레임워크 | NestJS                      |
| ORM    | Prisma                          |
| DB     | PostgreSQL                      |
| 인증   | Passport.js + Google OAuth + JWT |
| 포트   | 4000                            |

---

## 개발 원칙

- 타입은 `@mood-receipt/types`에서 import, 로컬 중복 정의 금지
- 모듈은 기능 단위로 분리 (auth, receipt, user)
- 에러 응답은 NestJS 기본 HttpException 활용
- 존재하지 않는 리소스는 반드시 NotFoundException (404)
- `as` 타입 캐스팅 금지
- **기능 구현과 테스트 코드를 동시에 작성한다** (Vitest)
  - 필수 엣지케이스: 에러 응답(4xx/5xx) / 빈 데이터(빈 배열·null) / 권한 없음(401·403)
- 기능 완료 시 성능 지표 보고: 응답 시간, Prisma 쿼리 수(N+1 여부)

---

## 인증 규칙

**백엔드는 쿠키를 모른다.** 표준 `Authorization: Bearer <token>` 헤더만 처리한다.
쿠키 ↔ 헤더 변환은 Next.js Route Handler가 담당한다 (`frontend.md` 참고).

- 로그인 성공 시 JWT를 **응답 body로** 내려준다 (쿠키 설정은 프론트 서버가 함)
- Guard는 `Authorization` 헤더에서 토큰을 읽는다
- CORS는 프록시 경유라 느슨하게 둘 필요 없다

## API 엔드포인트 (예정)

### 인증
| 메서드 | 경로                  | 설명                    |
| ------ | --------------------- | ----------------------- |
| GET    | /auth/google          | 구글 로그인 시작        |
| GET    | /auth/google/callback | 구글 OAuth 콜백         |
| GET    | /auth/me              | 내 정보 조회 (JWT 필요) |

### 영수증
| 메서드 | 경로            | 설명                          |
| ------ | --------------- | ----------------------------- |
| POST   | /receipts       | 영수증 생성 (JWT 필요)        |
| GET    | /receipts       | 내 영수증 목록 (JWT 필요)     |
| GET    | /receipts/:id   | 영수증 상세 (비로그인 가능)   |
| PATCH  | /receipts/:id   | 영수증 수정 (JWT + 본인 확인) |
| DELETE | /receipts/:id   | 영수증 삭제 (JWT + 본인 확인) |

---

## 내가 참고하는 파일

- `.claude/agents/planning.md` — 기획 및 기능 범위
- `.claude/agents/index.md` — 전체 협업 방식
- `packages/types/src/index.ts` — 공유 타입

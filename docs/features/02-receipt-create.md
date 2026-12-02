# 02. 영수증 작성

> 2026-12-01 ~ 2026-12-02 · `feature/api/category`, `feature/web/receiptCreate`, `feature/api/devLogin`

## 1. 요구사항

로그인한 사용자가 문화 경험 하나를 영수증으로 기록한다.

- 카테고리(영화/전시/책/공연), 제목, 감상일, 장소, 별점, 감상
- 저장하면 내 노트로 이동
- 비로그인 접근 차단

**범위에서 뺀 것**: 이미지. Mogeum 지시 — "일단 이미지 빼고 먼저 글자만 가자".
TMDB·네이버 책 API 연동과 파일 저장은 별도 기능으로 넘긴다.

**완료 기준**: 배포된 화면에서 영수증을 저장하면 DB 에 행이 남는다.

### 도메인별로 나눈 이유

처음에 카테고리와 영수증 API 를 한 번에 만들었다. Mogeum 지적 — "도메인별로
구분해서 작업했었어야지 카테고리 먼저 하고 영수증을 했어야지". 영수증은
카테고리 id 가 있어야 만들 수 있으므로 의존 방향대로 쪼갠다.

| 단계 | 내용 | 비고 |
| --- | --- | --- |
| 02-1 | 카테고리 조회 API | 영수증이 참조할 선택지 |
| 02-2 | 영수증 작성 API | 02-1 의 id 를 받는다 |
| 02-3 | 작성 화면 (프로토타입 → 구현) | |
| 02-4 | E2E 용 테스트 로그인 | 구글 동의 화면을 자동화할 수 없어서 |

## 2. 의사결정

| 결정 사항 | 선택지 | 선택 | 이유 |
| --- | --- | --- | --- |
| 카테고리 id | 프론트 하드코딩 / API 조회 | **API 조회** | 시드 순서에 따라 id 가 환경마다 다르다. 실제로 운영 DB 는 2~5 번이다. 하드코딩하면 환경마다 깨진다 |
| 입력 방식 | 별도 폼 → 미리보기 / 영수증에 직접 쓰기 | **영수증에 직접** | 결과물이 영수증이므로 쓰는 중에도 영수증으로 보이는 게 맞다. 미리보기 단계가 사라진다 |
| 별점 0.5 단위 검증 | class-validator 데코레이터 / 공유 함수 | **공유 `isValidRating`** | 0.5 배수 규칙은 데코레이터로 표현되지 않는다. DB CHECK 제약과 같은 규칙을 한 곳에 둔다 |
| 없는 카테고리 전송 | 500 그대로 / 400 변환 | **400** | Prisma `P2003`(FK 위반)은 사용자 입력 잘못이다. 500 은 서버 잘못이라는 뜻이라 거짓이다 |
| 작성자 결정 | 본문 `userId` / 토큰 | **토큰** | 본문을 믿으면 남의 이름으로 쓸 수 있다. `whitelist`+`forbidNonWhitelisted` 로 `userId` 가 오면 400 |
| 카테고리 첫 로드 | 클라이언트 조회 / 서버에서 미리 | **서버** | 선택지가 없으면 폼이 무의미하다. 첫 렌더에 이미 들어있게 서버에서 받는다 |
| 날짜 → 문자열 | `toISOString()` / 로컬 기준 포맷 | **로컬** | `toISOString` 은 UTC 라 한국 자정 직후에 날짜가 하루 밀린다 |
| 에러 표시 | 필드별 빨간 글씨 / 스낵바 | **스낵바** | 영수증 레이아웃에 에러 문구가 끼면 종이 비율이 흔들린다 |
| 영수증 크기 | 뷰포트 비례 / 고정폭 + 옆 가이드 | **고정 336px** | 비례로 키우면 모바일은 한 화면에 밀어넣고 데스크톱은 스크롤하게 되어 동작이 갈린다. Mogeum 지적 — "하나로 정해야하는거아냐?" |
| E2E 로그인 | `.env` 읽어 토큰 자체 발급 / 백엔드 테스트 엔드포인트 | **백엔드** | 실제 발급 경로를 그대로 탄다. 페이로드·만료 규칙을 테스트가 복제하지 않는다 |

## 3. 구현

```
apps/api/src/
├── category/
│   ├── category.controller.ts      GET /categories
│   ├── category.service.ts
│   └── category-slug.ts            string → CategorySlug 좁히기
├── receipt/
│   ├── receipt.controller.ts       POST /receipts, GET /receipts
│   ├── receipt.service.ts
│   ├── receipt.service.spec.ts
│   └── dto/create-receipt.dto.ts   + assertRating
└── auth/
    ├── auth.controller.ts          + POST /auth/dev-login (운영 404)
    └── auth.controller.spec.ts

apps/web/app/receipts/new/
├── page.tsx                        인증 + 서버에서 카테고리 → 2단 레이아웃
├── _server.ts                      서버 전용 카테고리 조회 (응답 검증)
├── _api.ts                         httpClient 호출만
├── _hooks.ts                       useCategories / useCreateReceipt
├── _model.ts                       타입 + 날짜·검증 순수 함수
├── _components/
│   ├── ReceiptForm.tsx             영수증 본체 (em 기반)
│   ├── AutoGrowTextarea.tsx        줄 수에 맞춰 늘어나는 입력
│   ├── DatePicker.tsx              커스텀 캘린더 (년·월 빠른 선택)
│   ├── StarRating.tsx              0.5 단위 별점
│   └── Snackbar.tsx                에러 표시
└── __tests__/model.test.ts
```

### 검증을 세 겹으로 둔 이유

같은 규칙을 세 곳에서 본다. 중복이지만 각각 막는 게 다르다.

| 위치 | 막는 것 |
| --- | --- |
| `_model.ts` `validate()` | 왕복 없이 즉시 피드백 |
| DTO + `assertRating` | API 직접 호출 (화면을 거치지 않는 요청) |
| DB CHECK 제약 | 마이그레이션·스크립트 등 앱을 우회한 쓰기 |

### 작성자를 토큰에서만 가져온다

`create(user.id, dto)` 로 `userId` 를 인자로 분리했다. DTO 에 `userId` 가 없고
`forbidNonWhitelisted` 가 켜져 있어 본문에 섞어 보내면 400 이다.

### `as` 를 쓰지 않은 지점

DB 의 `slug` 는 `string` 이고 공유 타입은 유니온(`CategorySlug`)이다.
`as CategorySlug` 로 믿지 않고 `category-slug.ts` 에서 `SLUGS.find()` 로 확인한 뒤
좁힌다. 모르는 값이면 던진다 — 조용히 통과시키면 화면에서 빈 라벨이 된다.

백엔드 응답을 받는 `_server.ts` 도 필드별로 런타임 검증한다.

### 이 기능에서 함께 정리한 것

- `http-client/index.ts`, `app/api/__tests__/route.test.ts` 의 `as` 캐스팅 제거
  (Mogeum 지시 — "다 고쳐")
- 배경이 뷰포트를 다 덮도록 `html`/`body` 로 이동

## 4. 성능 지표

로컬 프로덕션 빌드(`next build && next start`), 7회 중 중앙값. DB 는 Neon(US),
api 는 로컬이라 DB 왕복이 수치를 지배한다.

| 항목 | 측정값 | 비고 |
| --- | --- | --- |
| `/receipts/new` 비로그인 | 6.8 ms | 쿠키 없으면 백엔드 호출 안 함 |
| `/receipts/new` 로그인 | 160.1 ms | 세션 + 카테고리 조회 포함 |
| `/login` | 1.3 ms | 정적 |
| `GET /api/categories` (프록시) | 76.1 ms | 백엔드 직접 73.6 ms → 프록시 오버헤드 ≈ 2.5 ms |
| `POST /api/receipts` | 513 ms | 쓰기 + `include` 1회 |
| `GET /api/receipts` | 151.0 ms | |
| HTML 크기 (비로그인) | 20,303 bytes | 폼 미포함 |
| HTML 크기 (로그인) | 26,051 bytes | 폼 포함 |
| 쿼리 수 (카테고리 조회) | 1 | `findMany` |
| 쿼리 수 (영수증 작성) | 1 | `create` + `include` 는 1회 왕복 |
| 라우트 빌드 결과 | `◐` Partial Prerender | 정적 shell 먼저, 인증 결과는 스트리밍 |

## 5. 테스트

**단위 78개** (api 31 / web 47) 전부 통과. 이 기능에서 추가한 것:

| 파일 | 수 | 커버한 엣지케이스 |
| --- | --- | --- |
| `receipt.service.spec.ts` | 12 | **권한 없음**: 본문 `userId` 무시, 내 것만 조회. **에러 응답**: FK 위반 → 400, 알 수 없는 DB 에러는 그대로 전파, 모르는 slug 는 던진다. **빈 데이터**: 장소 공백·미전송 → `null`, 기록 없으면 `[]` |
| `receipts/new/__tests__/model.test.ts` | 17 | **빈 데이터**: 카테고리 미선택, 제목·감상 없음/공백뿐. **에러 응답**: 길이 초과. **경계값**: 최대 길이 통과, 별점 0 허용, 자정·23시 날짜 유지 |
| `auth.controller.spec.ts` | 4 | 운영에서 404 이고 `loginAsTestUser` 가 호출되지 않는다, 응답 키는 `token` 하나뿐 |

**E2E 15개** 전부 통과 (7.5s).

| 파일 | 수 | 검증 |
| --- | --- | --- |
| `new-receipt.spec.ts` | 3 | **비로그인 접근** → `/login`, 위조 토큰 차단, 폼이 비로그인 HTML 에 섞이지 않음 |
| `smoke.spec.ts` | 4 | 로그인 후 노트 열림, 새로고침 10연타, 404, 콘솔 에러 0 |
| `network.slow.spec.ts` | 1 | Slow 3G |
| `auth.spec.ts` | 6 | 01b 범위 (회귀 확인) |

### 깨져 있던 E2E 5개를 고쳤다

01b 가 `/notes` 에 인증을 붙였는데 기존 테스트는 비로그인으로 노트를 열고 있었다.
구글 동의 화면은 자동화할 수 없어 백엔드에 테스트 로그인을 뒀다.

`e2e/fixtures.ts` 의 `login()` 은 **수동 호출**이다. 자동으로 걸면 비로그인 차단
테스트가 같이 깨진다.

검증 대상도 바꿨다. 더미 문구(`"네가 있는 곳에 늘 예술이"`) 대신 `"님의 노트"` 를
본다 — 기능 03 이 더미를 실제 목록으로 바꿔도 깨지지 않는다.

### 테스트 로그인이 운영에 열리지 않는 근거

```
NODE_ENV === 'production' → NotFoundException
```

Render 는 `NODE_ENV=production` 이므로 배포본에서는 존재하지 않는 경로다.
열려 있으면 누구나 로그인되므로 단위 테스트로 404 를 고정했다.

## 6. Preview 파괴 테스트

- [x] **새로고침(F5) 연타** — `/notes` 10회 연타 후 내용 유지 (E2E 자동화)
- [x] **Slow 3G** — RTT 400ms / 500kbps 로 조이고 렌더 완료 **1515 ms**
- [x] **비로그인 URL 직접 접근** — `/receipts/new` → `/login`. 위조 토큰도 차단.
      비로그인 HTML 에 `발행하기`·`제목을 입력하세요` 0건
- [x] **실제 배포 화면에서 저장** — 영수증 "전시테스트"(id=9)가 운영 DB 에 저장됨

API 엣지케이스는 배포 경로(프록시 경유)로 직접 확인했다.

| 요청 | 응답 |
| --- | --- |
| 정상 저장 | 201 |
| 없는 카테고리(9999) | 400 `존재하지 않는 카테고리입니다` |
| 별점 0.3 | 400 `별점은 0~5 사이 0.5 단위여야 합니다` |
| `userId` 주입 | 400 `property userId should not exist` |
| 제목 빈 문자열 | 400 `제목을 입력해주세요` |
| 쿠키 없이 | 401 |

측정용으로 만든 행은 삭제했다. 현재 영수증은 id=9 하나.

## 7. 남은 것

- **기능 03 내 노트 목록** — `/notes` 가 아직 하드코딩된 더미 `Receipt.tsx` 를 그린다.
  id=9 가 DB 에 있는데도 화면에 안 보인다. `GET /receipts` 는 이미 있다
- **영수증 이미지** — TMDB·네이버 책 API + 파일 저장. 이 기능에서 의도적으로 뺐다
- **Slow 3G 를 배포 URL 에서 재확인** — 위 수치는 로컬 프로덕션 빌드다.
  Render Free 는 15분 무요청 시 슬립이라 첫 요청이 ~50초 걸린다. 그 상태의
  로딩 UI 를 아직 안 봤다
- `GET /receipts` 에 페이지네이션이 없다. 기록이 쌓이면 전부 내려온다
- 작성 성공 경로는 E2E 가 아니라 수동 확인이다. 테스트 로그인 픽스처가 생겼으니
  이제 자동화할 수 있다

# 07. 카테고리별 커스텀

> 2026-12-10 ~ 12-11 · `feature/api/categoryCustom`, `feature/web/categoryCustom`

## 1. 요구사항

Mogeum 지시 — *"카페 등의 태그도 추가해줘 카테고리에 그리고 책일땐 읽은 기간을
선택할 수 있게 이제 영수증이 카테고리에 따라 조금 커스텀 되었으면 좋겠어"*

세 가지다.

1. **카페** 카테고리 추가
2. **책은 읽은 기간**을 받는다 (하루가 아닐 수 있다)
3. 영수증이 **카테고리에 따라 달라진다**

**완료 기준**: 목록·상세·등록 세 화면에서 카테고리에 맞는 칸 이름이 나오고,
책에 기간을 넣어 발행할 수 있다.

## 2. 의사결정

| 결정 사항 | 선택지 | 선택 | 이유 |
| --- | --- | --- | --- |
| 기간 저장 | `endedAt` 한 칸 / 책 전용 테이블 / JSON | **`endedAt` 한 칸** | 필드 하나에 테이블을 더하는 건 과하다. 영화·전시에도 나중에 쓸 수 있다 |
| 무엇이 달라지는가 | 종이색·도장·별점 표현까지 / 최소한만 | **테이프 색 + 날짜 칸 이름** | Mogeum 판단 — 도장은 빼고 종이색은 통일. 테이프로만 구분한다 |
| 장소 칸 이름 | 카테고리별(극장·서점·카페) / 통일 | **"장소" 통일** | 수정 중에 카테고리를 바꾸면 이름이 튄다 |
| 책 날짜 입력 | 종료일 선택 칸 / 하루·기간 토글 | **토글** | Mogeum 지적 — 칸 이름이 "읽은 기간" 인데 값이 하루치인 모순. 기간이면 시작·종료 둘을 받는다 |
| 메뉴(카페) | 문자열 한 칸 / 품목 테이블 | **다음 기능으로** | Mogeum 판단 — 진짜 영수증처럼 품목이 줄마다 찍히는 쪽. 수량까지 넣으려면 문자열로는 파싱이 깨진다 |
| 기간 역순 차단 | 앞단만 / DB CHECK 까지 | **양쪽 다** | Mogeum 지시("막자"). 별점 전례와 같다 |
| 카페 테이프 색 | 갈색 유지 / 바꾸기 | **커피 다크브라운** | 기존 갈색은 종이에 얹히면 영화(벽돌)와 체감 거리 19.9 로 가장 가까웠다 |
| 책 테이프 색 | 머스타드 유지 / 바꾸기 | **청록** | Mogeum 선택. 머스타드는 비워둔다 |

## 3. 구현

```
apps/api/
├── prisma/
│   ├── migrations/20261210094500_add_category_custom_fields/
│   │   └── endedAt·menu 추가 + 기간 CHECK + 카페 INSERT
│   ├── seed.ts                     + 카페
│   └── cleanup-e2e.cjs             E2E 누적분 정리 (신규)
└── src/
    ├── category/category-slug.ts   + cafe
    └── receipt/
        ├── dto/create-receipt.dto.ts  + endedAt·menu, assertPeriod
        ├── dto/update-receipt.dto.ts  + endedAt·menu (빈 문자열로 지움)
        └── receipt.service.ts         기간 검증·저장·직렬화

packages/types/src/index.ts
    CategorySlug + "cafe", Receipt + endedAt·menu
    isValidPeriod · usesPeriod · usesMenu

apps/web/app/
├── components/Receipt.tsx          테이프 5색, dateLabel·formatPeriod
├── notes/_model.ts                 + dateLabel · formatPeriod · countDays
├── notes/_server.ts                parseReceipt 가 새 필드 읽음
└── receipts/
    ├── new/_model.ts               FormState.endedAt, 기간 검증
    ├── new/_components/
    │   ├── ReceiptForm.tsx         날짜 칸 토글 구조
    │   └── PeriodToggle.tsx        하루 / 기간 (신규)
    └── [id]/_model.ts              ReceiptUpdateBody.endedAt

apps/web/e2e/
├── category-custom.spec.ts         E2E 7 (신규)
└── fixtures.ts                     seedReceipt 자동 정리 + slug·endedAt 옵션
```

### 카테고리를 따라 달라지는 것은 셋뿐이다

| | 영화 | 전시 | 책 | 공연 | 카페 |
| --- | --- | --- | --- | --- | --- |
| 테이프 | 벽돌 | 파랑 | **청록** | 보라 | **커피** |
| 날짜 칸 | 관람일 | 관람일 | **읽은 기간** | 관람일 | **방문일** |
| 전용 칸 | — | — | 기간(시작·종료) | — | 메뉴(기능 08) |

종이색·제목·장소 칸 이름·별점 표현은 **전부 같다.** 처음에 종이색과 도장까지
다르게 만들었으나 Mogeum 판단으로 걷어냈다.

### 테이프 색은 눈이 아니라 거리로 골랐다

종이(`#f2ede4`)에 알파 `.72` 로 얹힌 실제 색끼리 가중 유클리드 거리를 재서
골랐다. 기존 카페 갈색은 영화(벽돌)와 **19.9** 로 5색 중 가장 가까웠다 —
목록에 나란히 놓이면 구분이 흐려진다.

```
전시 ↔ 책      22.8   ← 새 세트에서 가장 가까운 쌍
영화 ↔ 공연    23.4
책   ↔ 카페    43.4
공연 ↔ 카페    50.3
```

최소 거리가 19.9 → **22.8** 로 올라갔다. 색을 바꿀 때는 이 거리를 함께 본다.

### 같은 규칙을 세 곳이 공유한다

기간 역순(`endedAt < viewedAt`)은 세 겹으로 막는다.

| 층 | 수단 |
| --- | --- |
| 화면 | `validate` · `validateUpdate` → 요청을 보내지 않는다 |
| API | `assertPeriod` → 400 |
| DB | `receipts_ended_after_viewed_check` → 제약 위반 |

세 곳이 공유 타입의 **`isValidPeriod` 한 함수**를 본다. 규칙을 복사하지 않으므로
한쪽만 느슨해지는 일이 없다. 같은 날은 허용한다 — 하루에 다 읽은 책도 있다.

### 수정에서 기간을 지울 수 있어야 한다

`endedAt` 에 빈 문자열을 보내면 지운다. `place` 와 같은 규칙이다.

```
endedAt: "2026-12-01"  →  기간 설정
endedAt: ""            →  기간 지움 (null)
endedAt 없음           →  그대로 둠
```

`IsDateString` 이 빈 문자열을 먼저 막아서 `@ValidateIf` 로 값이 있을 때만
형식을 본다.

### 한쪽만 보낸 수정은 저장된 값과 비교한다

`updateMine` 의 함정이다. `endedAt` 만 보냈을 때 저장된 `viewedAt` 과 비교하지
않으면 거꾸로인 기간이 통과해 DB CHECK 에서 500 이 난다.

```ts
if (dto.viewedAt !== undefined || dto.endedAt !== undefined) {
  const current = await this.findOneMine(userId, id);
  const viewedAt = dto.viewedAt ?? current.viewedAt;
  const endedAt = dto.endedAt !== undefined ? dto.endedAt || null : current.endedAt;
  assertPeriod(viewedAt, endedAt);
}
```

기간과 무관한 수정에서는 이 조회를 하지 않는다.

### 날짜 계산은 문자열로, 날수만 Date 로

`new Date("2026-12-01")` 은 UTC 자정으로 읽혀 한국에서 하루 밀린다.
`YYYY-MM-DD` 는 사전순 비교가 날짜순과 같아 비교·표시는 문자열로 한다.
날수를 셀 때만 로컬 자정끼리 뺀다.

서머타임이 있는 시간대에서는 하루가 23시간이나 25시간이 되어 나눗셈이 틀어진다.
`Math.round` 가 흡수한다 — `TZ=America/New_York` 으로 돌려 확인했다.

## 4. 성능 지표

로컬 프로덕션 빌드, 7회 중앙값. 영수증 57장 기준.

| 항목 | 측정값 | 비고 |
| --- | --- | --- |
| `GET /categories` | 74.5 ms | 5개 |
| `GET /receipts` 목록 | 150.3 ms | |
| `GET /receipts/:id` 기간 있음 | 148.0 ms | 목록과 같다 — 컬럼 2개 추가의 비용은 없다 |
| `POST /receipts` 기간 포함 | 368.1 ms | |
| `PATCH /receipts/:id` 기간만 | 518.3 ms | 기간 검증용 조회가 한 번 더 붙는다 |
| `GET /notes` | 812.9 ms | 영수증 57장 |
| `GET /receipts/new` | 100.3 ms | |
| HTML `/notes` | 577,448 bytes | 57장 |
| HTML `/receipts/new` | 25,631 bytes | |
| HTML `/receipts/:id` | 27,773 bytes | |

빌드 마커는 그대로다 — `/notes` `/receipts/new` `/receipts/[id]` 모두 `◐`(PPR).

**`PATCH` 가 상세의 3.5배**인 것은 기간 검증 때문이다. 두 필드가 함께 성립해야
하므로 저장된 값을 먼저 읽는다. 기간과 무관한 수정에는 이 비용이 없다.

### E2E 누적분을 치워 목록이 4배 작아졌다

작업 중 발견한 것이다. 기존 E2E 가 뒷정리를 하지 않아 테스트 계정에 영수증이
**189장** 쌓여 있었다.

| | 전 | 후 |
| --- | --- | --- |
| 살아있는 영수증 | 238장 | 57장 |
| HTML `/notes` | 2,118,455 bytes | 577,448 bytes |
| `GET /notes` | 1.71 s | 0.48 s |
| Slow 3G 렌더 | 11,366 ms | 3,413 ms |

이 때문에 "새로고침 연타" E2E 2건이 30초 타임아웃으로 터지고 있었다.
**이 기능의 변경 때문이 아니었다** — HTML 2.1MB 중 이번 변경분은 약 8KB(0.4%)다.

## 5. 테스트

**단위 347개** (web 223 / api 99 / types 25) 전부 통과. 이 기능에서 추가한 것:

| 파일 | 수 | 커버한 엣지케이스 |
| --- | --- | --- |
| `types/index.test.ts` | 11 | 기간 역순·같은 날·해 넘김·**빈 데이터**(종료일 없음), 카테고리별 전용 필드 |
| `receipt.service.spec.ts` | 12 | **에러 응답**: 역순 400(작성·수정). 한쪽만 보낸 수정을 저장된 값과 비교. **빈 데이터**: 빈 문자열로 지움 |
| `notes/__tests__/model.test.ts` | 16 | 기간 포맷·날수·윤년·서머타임·**에러 응답**(깨진 날짜) |
| `notes/__tests__/server.test.ts` | 4 | 새 필드 파싱, **빈 데이터**(키 없는 응답), 타입 틀린 행 걸러내기, 카페 slug 수용 |
| `components/__tests__/Receipt.test.tsx` | 6 | 카테고리별 칸 이름·기간 표시·테이프 5색 구분 |
| `receipts/new/__tests__/ReceiptForm.test.tsx` | 7 | 토글, 카테고리 전환 시 종료일 버리기 |
| `e2e/category-custom.spec.ts` | 7 | 목록·등록·상세 세 화면, 발행 후 기간 유지, 콘솔 에러 |

**E2E 57개 전부 통과** (7개 추가).

### 고친 것마다 일부러 깨뜨려 확인했다

| 되돌린 것 | 실패 |
| --- | --- |
| `create` 의 `assertPeriod` 제거 | 1 |
| 수정에서 저장된 값 비교 생략 | 2 |
| 빈 문자열 처리 제거 | 1 |
| 같은 날 분기 제거 | 1 |
| 양 끝 포함(+1) 제거 | 4 |
| 연도 떼기 제거 | 3 |
| `Math.round` → `Math.floor` | 1 (TZ=America/New_York) |
| 날짜 칸 이름 고정 | 3 |
| 기간 무시 | 1 |
| 테이프 색 전부 같게 | 1 |
| `parseReceipt` 타입 검증 제거 | 1 |
| `SLUGS` 에서 `cafe` 제거 | 1 |
| 카테고리 전환 시 종료일 유지 | 1 |
| 토글을 모든 카테고리에 | 1 |

변이를 한 번에 여러 개 넣으면 복원이 어긋나 결과가 무의미해진다 —
하나씩 격리해서 돌렸다.

## 6. Preview 파괴 테스트

- [x] **새로고침 연타** — 10연타 후에도 목록 유지 (누적분 정리 후 통과)
- [x] **Slow 3G** — 3,413 ms 에 끝까지 렌더
- [x] **비로그인 URL 직접 접근** — 보호된 경로 전부 `/login` 으로
- [x] **기간 역순 직접 요청** — 400, DB CHECK 까지 3겹
- [x] **카테고리 전환** — 책에 기간을 넣고 영화로 바꾸면 종료일이 붙지 않는다
- [ ] **실제 배포 화면** — 로컬 프로덕션 빌드까지만 확인했다

## 7. 남은 것

- ~~카페 버튼이 등록 폼에 없다~~ — **틀린 기록이었다.** 카테고리는 API 에서
  받아오므로 DB 에 카페를 넣은 시점에 버튼도 함께 나왔다. 확인하지 않고
  "없다" 고 적었다.
  "버튼 5개는 한 줄에 안 들어간다" 도 틀렸다 — 실측하니 296px 안에 190px 로
  들어간다(여유 106px). 폭을 재지 않고 넘칠 것이라 가정했다
- **`menu` 컬럼이 쓰이지 않는다.** 마이그레이션으로 만들었으나 품목 테이블로
  갈 예정이라 화면에 그리지 않는다. 기능 08 에서 `menu_items` 로 교체하며 지운다
- **페이지네이션이 없다.** 영수증 57장에 HTML 577KB 다. 장당 약 10KB 라
  200장이면 2MB 를 넘는다. E2E 누적분을 치워 미뤘을 뿐 해결하지 않았다
- **배포 URL 파괴 테스트** — 실제 화면 미확인
- **`Snackbar.tsx` lint 에러 1건** — 기능 02 때부터 있던 것

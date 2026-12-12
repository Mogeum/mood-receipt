# 08. 책 저자와 카페 메뉴 품목

> 2026-12-12 · `feature/api/bookAuthor`, `feature/web/bookAuthor`

## 1. 요구사항

Mogeum 지시 — *"책에는 저자값을 필수로 받으려고 해"*, 그리고 기능 07 에서
미룬 카페 메뉴를 품목 단위로 받는다.

> *"진짜 영수증처럼 메뉴는 하나씩 등록하게끔할게할지"*

**완료 기준**: 책을 쓸 때 저자가 없으면 발행되지 않고, 카페에 품목을 줄마다
적어 목록·상세에서 볼 수 있다.

## 2. 의사결정

| 결정 사항 | 선택지 | 선택 | 이유 |
| --- | --- | --- | --- |
| 저자 저장 | `author` 컬럼 / `place` 재사용 | **`author` 컬럼** | Mogeum 선택. 책에 서점도 적을 수 있고, 나중에 "저자로 모아보기" 를 붙이기 쉽다 |
| 저자 필수 범위 | 화면·API 만 / DB 도 NOT NULL | **DB 도 NOT NULL** | Mogeum 선택. 기존 행은 직접 채운다고 하셨다 |
| "책일 때만 필수" 를 DB 로 | CHECK 제약 / 두지 않음 | **두지 않음** | `categoryId` 를 SQL 에 박으면 환경마다 id 가 달라 제약이 조용히 깨진다. `usesAuthor` 한 함수로 모아 화면·API 가 본다 |
| 메뉴 저장 | 문자열 / 품목 테이블 / JSON | **품목 테이블** | 수량을 넣으려면 문자열로는 파싱이 깨진다(`"아메리카노 x라지"`). JSON 은 `as` 금지 규칙 때문에 검증 코드가 더 늘어난다 |
| 품목 가격 | 넣는다 / 넣지 않는다 | **넣지 않는다** | Mogeum 판단 — *"가격은 넣을 필요 없어"*. 문화 기록이지 가계부가 아니다 |
| 품목 합계 줄 | `3종 4개` 표시 / 없음 | **없음** | 영수증 합계는 금액이라 익숙한데 개수만 세면 어색하다 |
| 품목 수정 | 줄 단위 부분 수정 / 통째 교체 | **통째 교체** | 어느 줄이 바뀌었는지 맞추는 것보다 단순하고, 순서가 배열 순서를 그대로 따른다 |
| 빈 품목 줄 | 400 으로 거부 / 버린다 | **버린다** | 줄을 추가해놓고 안 채우는 것이 정상적인 사용 흐름이다. 400 이면 무엇을 지우라는 것인지 알기 어렵다 |
| 카테고리 전환 시 전용 값 | 비운다 / 남긴다 | **남긴다** | Mogeum 선택. 잘못 눌렀다가 돌아와도 다시 쓰지 않아도 된다 — 전송에서 걸러낸다 |
| 카드 높이 | 내용을 깎는다 / 그리드에서 맞춘다 | **그리드 (`auto-rows-fr`)** | Mogeum 선택. 저자·품목으로 87px 까지 벌어진 것을 카드 내용을 깎지 않고 맞춘다 |

## 3. 구현

```
apps/api/
├── prisma/
│   ├── schema.prisma               + author(NOT NULL), MenuItem 모델, - menu
│   └── migrations/20261212101500_add_book_author_and_menu_items/
│       └── DROP menu / ADD author + DROP DEFAULT / menu_items + CHECK 2개
└── src/receipt/
    ├── dto/menu-item.dto.ts        품목 한 줄 (신규)
    ├── dto/create-receipt.dto.ts   + author·menuItems, assertAuthor
    ├── dto/update-receipt.dto.ts   + author·menuItems
    ├── receipt.service.ts          slugOf · toMenuRows · 품목 트랜잭션
    └── category-fields.live.spec.ts  실제 서버 통합 19 (신규)

packages/types/src/index.ts
    MenuItem · MenuItemInput, Receipt.author · menuItems
    usesAuthor · isValidAuthor · isValidMenuItem
    CATEGORY_NAMES · CATEGORY_NAME_LIST

apps/web/app/
├── components/Receipt.tsx          저자 줄, 품목 3줄 + "외 N종"
├── notes/
│   ├── _server.ts                  parseMenuItems, 저자 검증
│   └── _components/ReceiptGrid.tsx auto-rows-fr
└── receipts/
    ├── new/
    │   ├── page.tsx                안내문을 공유 상수로
    │   ├── _model.ts               FormState + 2개, validate(form, slug)
    │   ├── _hooks.ts               useCreateReceipt 에 onSuccess
    │   └── _components/
    │       ├── ReceiptForm.tsx     저자 칸, 품목 칸, 전송 필터
    │       └── MenuItemsField.tsx  품목 추가·삭제·수량 (신규)
    └── [id]/_model.ts              ReceiptUpdateBody + 2개
```

### 기존 행을 통과시키되 기본값은 남기지 않는다

`author` 를 NOT NULL 로 추가하려면 기존 114행에 값이 있어야 한다.
기본값으로 통과시킨 뒤 **그 기본값을 떼낸다.**

```sql
ALTER TABLE "receipts" ADD COLUMN "author" TEXT NOT NULL DEFAULT '';
ALTER TABLE "receipts" ALTER COLUMN "author" DROP DEFAULT;
```

기본값을 남기면 저자를 빼먹은 요청이 조용히 빈 문자열로 저장되어 "필수" 가
무의미해진다. 떼낸 뒤에는 `author` 없는 INSERT 가 `23502`(not_null_violation)
로 거부된다 — 직접 때려서 확인했다.

### "책일 때만 필수" 는 DB 로 표현하지 않는다

`author` 는 전 카테고리 NOT NULL 이고, 책이 아니면 서버가 빈 문자열로 채운다.
DB 는 "컬럼이 항상 있다" 만 보장한다.

CHECK 제약으로 책만 강제하려면 `categoryId` 를 SQL 에 박아야 하는데,
카테고리 id 는 환경마다 다르다 — 어제 E2E 픽스처에 "id 를 박아두지 않는다"
고 써둔 것과 같은 이유다. 제약이 조용히 깨진다.

그 판단은 공유 타입의 `usesAuthor` 한 함수에 모았다. `endedAt` 이 이미
같은 구조다(`usesPeriod`).

| 층 | 저자가 책에서 필수인 것을 | 수단 |
| --- | --- | --- |
| 화면 | 발행 버튼이 막힌다 | `validate(form, slug)` |
| API | 400 | `assertAuthor(slug, author)` |
| DB | 보장하지 않는다 | NOT NULL 뿐 |

### 품목은 통째로 바꾼다

`updateMany` 는 중첩 쓰기를 받지 못해 품목을 별도 쿼리로 쓴다.
보낸 배열로 전부 교체한다 — 지우고 다시 넣는다.

```ts
await this.prisma.$transaction([
  this.prisma.menuItem.deleteMany({ where: { receiptId: id } }),
  ...(items.length > 0 ? [this.prisma.menuItem.createMany({ data: … })] : []),
]);
```

순서(`order`)가 배열 순서를 그대로 따라가고, 어느 줄이 바뀌었는지 맞추지
않아도 된다. **번호는 공백 줄을 걸러낸 뒤에 매긴다** — 먼저 매기면 버린
자리에 구멍이 남아 `order` 가 0 부터 시작하지 않는다.

### 카테고리를 바꿔도 적어둔 값을 지우지 않는다

기능 07 에서는 카테고리를 바꿀 때 전용 값을 비웠다. 이번에 **남기는 쪽으로
바꿨다**(Mogeum 선택) — 잘못 눌렀다가 돌아와도 다시 쓰지 않아도 된다.

대신 **전송에서 걸러낸다.** 폼에 값이 남아 있어도 쓰지 않는 카테고리의
값은 보내지 않는다.

```ts
endedAt:   isPeriod && form.endedAt ? toYmd(form.endedAt) : isEdit ? "" : undefined,
author:    isAuthor ? form.author.trim() : undefined,
menuItems: isCafe ? form.menuItems.filter((i) => i.name.trim()) : undefined,
```

수정에서 카페→영화로 바꾸면 `menuItems` 를 보내지 않는데, 서버가
`categoryId` 를 보고 품목을 비운다 — 실제 요청으로 확인했다.

## 4. 성능 지표

로컬 프로덕션 빌드, 7회 중앙값. 영수증 59장.

| 항목 | 측정값 | 비고 |
| --- | --- | --- |
| `GET /receipts` 목록 | 221.8 ms | 품목까지 함께 읽는다 |
| `GET /receipts/:id` 책 | 216.8 ms | 목록과 같다 |
| `GET /receipts/:id` 카페(품목 3) | 218.4 ms | 품목 조인의 비용이 드러나지 않는다 |
| `POST /receipts` 책+저자 | 507.7 ms | `slugOf` 조회가 한 번 붙는다 |
| `POST /receipts` 카페+품목 3 | 648.6 ms | 품목 INSERT 3건 |
| `PATCH` 품목 교체 | 1021.5 ms | 조회 + 트랜잭션(DELETE+INSERT) |
| `GET /notes` | 1778.8 ms | 59장, HTML 675KB |
| `GET /receipts/new` | 112.8 ms | |
| HTML `/receipts/:id` | 27,580 bytes | |

빌드 마커는 그대로 `◐`(PPR) — `/notes` `/receipts/new` `/receipts/[id]`.

**`PATCH` 가 상세의 4.7배**다. 품목을 통째로 바꾸므로 조회 → DELETE → INSERT
가 이어진다. 품목을 건드리지 않는 수정에는 이 비용이 없다.

### 카드 높이를 그리드에서 맞췄다

저자·품목 줄이 들어오면서 기능 03 에서 고정한 카드 높이가 깨졌다.
`min-h-[420px]` 는 **최소**값이라 내용이 늘면 카드가 길어진다.

| | 전 | 후 |
| --- | --- | --- |
| 영화 | 440px | 526px |
| 책(저자 1줄) | 465px | 527px |
| 카페(품목 4개) | 527px | 527px |
| **차이** | **87px** | **1px** |

`auto-rows-fr` 로 행 높이를 같게 하고 `li`→`Link`→`article` 세 층에 `h-full`
을 흘려보냈다 — 한 층이라도 빠지면 늘어나지 않는다. 1px 은 기울임(rotate)
때문이고 기존 허용치(6px) 안이다.

## 5. 테스트

**테스트 424개** (web 238 / api 142 / types 44) 전부 통과.
api 142 에는 실제 서버 통합 35개(4001 이 떠 있을 때만)가 포함된다 —
이 기능에서 19개를 더했다.

| 파일 | 수 | 커버한 엣지케이스 |
| --- | --- | --- |
| `types/index.test.ts` | 19 | 저자 공백 우회, 수량 경계(0·-1·1.5·100), 품목명 길이, `CATEGORY_NAMES` 누락 |
| `receipt.service.spec.ts` | 14 | **에러 응답**: 책에 저자 없음 400(작성·수정). **빈 데이터**: 공백 품목 버림, 순서 0부터. 책→영화 저자 삭제 |
| `category-fields.live.spec.ts` | 19 | 실제 서버 — DB CHECK·Cascade·트랜잭션. 서버 꺼지면 자동 skip |
| `components/__tests__/Receipt.test.tsx` | 4 | 저자 줄·품목 줄, **빈 데이터**: 없으면 영역 자체가 없음 |
| `notes/__tests__/server.test.ts` | 4 | `parseMenuItems`, 깨진 품목 행 거르기 |
| `receipts/new/__tests__/ReceiptForm.test.tsx` | 13 | 저자 필수, 품목 추가·삭제·수량 클램프, 전송 필터 |

**E2E 58개** 전부 통과. 작성 폼 초기화와 카드 높이를 추가로 검증한다.

### 고친 것마다 일부러 깨뜨려 확인했다

| 되돌린 것 | 실패 |
| --- | --- |
| `assertAuthor` 제거 | 3 |
| 수정에서 저장된 저자 안 봄 | 1 |
| 책→영화 전환 시 저자 안 지움 | 1 |
| 품목을 안 쓰는 카테고리에도 저장 | 1 |
| `order` 를 걸러내기 전에 매김 | 1 |
| 저자·품목 타입 검증 제거 | 2 |
| 저자 칸·품목 영역을 항상 그림 | 2 |
| 전송 필터 제거 (저자·품목·기간) | 4 |
| 발행 후 폼 초기화 제거 | 1 (E2E) |
| `auto-rows-fr` 제거 | 1 (E2E) |

**두 번은 변이가 안 잡혀 테스트를 보강했다.**
품목 영역은 "× N 이 없다" 만 봐서 빈 `<ul>` 이 생기는 것을 놓쳤고,
카드 높이는 같은 카테고리 두 장만 만들어 원래 높이가 같았다.

## 6. Preview 파괴 테스트

- [x] **새로고침 연타** — 10연타 후에도 목록 유지
- [x] **Slow 3G** — 끝까지 렌더
- [x] **비로그인 URL 직접 접근** — 보호된 경로 전부 `/login` 으로
- [x] **저자 없이 직접 요청** — 400, DB 는 `23502` 로 거부
- [x] **수량 0·음수 직접 요청** — 400, DB CHECK 까지 2겹
- [x] **카테고리 전환** — 전용 값이 다른 카테고리에 붙지 않는다
- [x] **발행 후 재진입** — 폼이 비워진다
- [ ] **실제 배포 화면** — 로컬 프로덕션 빌드까지만 확인했다

## 7. 남은 것

- **소프트 삭제된 영수증의 품목이 남는다.** `onDelete: Cascade` 는 행이 실제로
  지워질 때만 동작한다. 현재 `menu_items` 181건 중 **177건**이 지워진 영수증
  소유다. 조회가 `alive` 필터를 거치므로 **노출은 없다**(상세 404 확인).
  영수증 본문도 같은 방식으로 남기고 있어 일관되지만, 계속 쌓인다
- **기존 책 2장에 저자가 없다.** `id 348` 인간실격, `id 255` Rebecca.
  마이그레이션이 빈 문자열로 통과시킨 행이다 — 수정하려면 저자를 먼저 채워야
  저장된다
- **`order` 절대값은 통합 테스트로 검증할 수 없다.** 매번 전체 교체라
  `order` 가 1,2 든 0,1 이든 정렬 결과가 같다. 단위 테스트가 저장 인자를
  직접 보고 잡는다. 통과하지만 아무것도 검증하지 않는 테스트는 지웠다
- **페이지네이션이 없다.** 영수증 59장에 HTML 675KB. 기능 07 에서 적은 그대로다
- **배포 URL 파괴 테스트** — 실제 화면 미확인
- **`Snackbar.tsx` lint 에러 1건** — 기능 02 때부터 있던 것

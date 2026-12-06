# 05. 영수증 상세·수정·삭제 (프론트)

> 2026-12-06 · `feature/web/receiptDetail`

## 1. 요구사항

영수증 한 장을 열어서 보고, 고치고, 지운다. [04](./04-receipt-rud.md) 에서 만든
API 를 화면에 붙인다.

- 목록 카드를 누르면 상세로 간다 (기능 03 에서 미뤄둔 것)
- 없는 영수증·남의 영수증은 404
- 삭제는 확인을 거친다

**완료 기준**: 배포된 화면에서 영수증을 열고 고치고 지울 수 있다.

## 2. 의사결정

| 결정 사항 | 선택지 | 선택 | 이유 |
| --- | --- | --- | --- |
| 라우트 | `/:id` 한 화면 / `/:id` + `/:id/edit` | **한 화면** | 작성도 미리보기 없이 영수증에 직접 쓴다. 나누면 같은 영수증을 그리는 코드가 두 벌이 된다 |
| 기본 상태 | 바로 수정 가능 / 읽기 전용 | **읽기 전용** | 처음엔 바로 수정 상태로 열었다. Mogeum 지적 — "상세에서 수정모드를 키는게 맞지 왜 바로 수정모드가 열려". 보려고 눌렀는데 입력창이 열려 있으면 실수로 고친다 |
| 폼 재사용 | 새로 작성 / `ReceiptForm` 고치기 | **고치기** | 영수증 모양이 두 벌이 되지 않는다 |
| 재사용 방식 | 제출 함수를 props 로 / `mode` props | **`mode`** | Mogeum 지시. 폼이 생성·수정 훅을 둘 다 알게 되지만 호출부가 단순하다 |
| 수정 요청 본문 | 공유 `UpdateReceiptBody` / 프론트 전용 | **프론트 전용** | 공유 타입은 `Partial` 이라 `{}` 도 통과한다. 수정 화면은 폼 전체를 보내므로 필수로 둔다. Mogeum 지시 — "수정에선 이걸로만 검증해" |
| 삭제 버튼 위치 | 읽기 상태 / 수정 상태 / 둘 다 | **읽기 상태** | 수정 중에 옆에 있으면 저장하려다 누른다 |
| 삭제 버튼 모양 | 버튼 / 텍스트 링크 | **텍스트 링크** | 눈에 덜 띄어야 실수가 줄어든다 |
| 모달 확인 버튼 | 검정 / 벽돌색 | **벽돌색** | 되돌릴 수 없는 동작이라 색으로 경고한다 |
| 404 화면 | Next 기본 / 전용 | **전용 (`not-found.tsx`)** | "This page could not be found" 대신 찢긴 영수증. Mogeum 요청 |
| `params` 위치 | Suspense 밖 / 안 | **안** | 밖에서 `await` 하면 라우트 전체가 프리렌더를 못 한다 (아래 참고) |

## 3. 구현

```
apps/web/app/receipts/[id]/
├── page.tsx                      인증 → 조회 → 폼 / 실패 문구
├── not-found.tsx                 찢긴 영수증 404
├── _server.ts                    서버 조회 (ReceiptResult)
├── _api.ts                       조회·수정·삭제 호출
├── _hooks.ts                     useUpdateReceipt / useDeleteReceipt
├── _model.ts                     ReceiptUpdateBody + validateUpdate
├── _components/DeleteDialog.tsx  삭제 확인 모달
└── __tests__/                    모델 12 · 서버 13 · 폼 25

apps/web/app/receipts/new/_components/
├── ReceiptForm.tsx               + mode / readOnly / 삭제 버튼
├── AutoGrowTextarea.tsx          + readOnly
├── StarRating.tsx                + readOnly
└── DatePicker.tsx                + readOnly

apps/web/app/notes/_components/ReceiptGrid.tsx   카드 → 상세 링크
apps/web/app/components/Receipt.tsx              TAPE export
apps/web/e2e/receipt-detail.spec.ts              E2E 13
```

### 읽기 → 수정 → 저장

```
읽기   [ 수정하기 ]        입력 전부 잠김 + 이 영수증 삭제
수정   [ 취소 ] [ 저장하기 ]
저장   읽기로 복귀 + "저장했습니다"
```

취소하면 고치던 값을 버리고 원래 값으로 되돌린다.

### 복사하지 않고 공유한 것

| 대상 | 방법 |
| --- | --- |
| `parseReceipt` | `notes/_server.ts` 에 `export` 추가 |
| `toMessage` | `receipts/new/_hooks.ts` 에 `export` 추가 |
| `TAPE` (카테고리 색) | `components/Receipt.tsx` 에 `export` 추가 |
| 길이 상수 | `receipts/new/_model.ts` 에서 import |

처음에 `parseReceipt` 를 `_libs` 로 올리자고 했다가, Mogeum 지적으로 되돌렸다 —
"모델을 공유하는데 왜 상세로 오는 모델을 따로 또 만드냐". `Receipt` 는 공유 타입을
그대로 쓰고, 새로 만든 타입은 `ReceiptUpdateBody` 하나뿐이다.

### 없음과 장애를 구분한다

```ts
export type ReceiptResult =
  | { ok: true; receipt: Receipt }
  | { ok: false; reason: "notFound" | "error" };
```

`notFound` 면 찢긴 영수증 화면, `error` 면 "다시 시도" 문구. 뭉개면 서버가 죽었을 때
영수증이 지워진 것처럼 보인다.

### 삭제 모달의 안전장치

- 열리면 **취소**에 포커스 (엔터 연타로 지우는 것 방지)
- Escape · 바깥 클릭으로 닫힘
- 삭제 중에는 두 버튼 모두 비활성
- 수정 중에는 삭제 링크 자체가 없음

## 4. 성능 지표

로컬 프로덕션 빌드(`next build && next start`), 7회 중 중앙값.
테스트 계정에 **영수증 124장** (E2E 가 실행마다 만든다).

| 항목 | 측정값 | 비고 |
| --- | --- | --- |
| `/receipts/:id` 로그인 | 297.9 ms | 세션 + 영수증 + 카테고리 (병렬) |
| `/receipts/:id` 비로그인 | 7.4 ms | 쿠키 없으면 백엔드 호출 안 함 |
| `/receipts/:id` 없는 id | 176.4 ms | 404 화면. 조회 1회만 |
| `/notes` (목록 124장, 비교용) | 291.0 ms | |
| HTML 로그인 | 28,684 bytes | 영수증 한 장 |
| HTML 비로그인 | 21,670 bytes | 내용 없음 |
| 라우트 빌드 결과 | `◐` Partial Prerender | |

**상세가 목록(124장)과 거의 같은 297.9ms** 인 것은 DB 왕복이 수치를 지배하기
때문이다. 목록은 124장을 한 번에 읽고, 상세는 영수증 1장 + 카테고리를
`Promise.all` 로 병렬 조회한다 — 둘 다 왕복 1~2회다.

없는 id 가 176.4ms 로 빠른 것은 카테고리를 조회하기 전에 `notFound()` 로
빠지기 때문이다.

## 5. 테스트

**단위 145개** (기존 117 → 145) 전부 통과. 이 기능에서 추가한 것:

| 파일 | 수 | 커버한 엣지케이스 |
| --- | --- | --- |
| `[id]/__tests__/model.test.ts` | 12 | **빈 데이터**: 제목·감상 없음, 장소 생략. **에러 응답**: 길이 초과. **경계값**: 정확히 최대 길이, 별점 0 |
| `[id]/__tests__/server.test.ts` | 13 | **권한 없음**: 토큰 없음·401. **에러 응답**: 500·연결 실패·깨진 응답·모르는 slug. 404 와 장애 구분 |
| `[id]/__tests__/ReceiptForm.edit.test.tsx` | 25 | 읽기 전용 6 · 수정 11 · 삭제 7 · 작성 회귀 2 |

**E2E 36개** 전부 통과. 이 기능에서 추가한 `receipt-detail.spec.ts` 13개:

```
목록 카드 → 상세 이동
읽기로 열린다 (타이핑해도 안 바뀜)
수정 → 저장 → 새로고침해도 유지
수정 → 취소 → 값 복구
에러 응답: 제목 비우고 저장하면 막힘
삭제 확인 모달 (취소하면 안 지워짐)
삭제 → 목록에서 사라짐 → 상세는 404
빈 데이터: 없는 id · 숫자 아닌 id
권한 없음: 비로그인 · 위조 토큰
HTML 누출 없음 / 콘솔 에러 0
```

`seedReceipt()` 가 id 와 제목을 돌려주도록 고쳐서, 테스트마다 자기 영수증을
만든다. 남의 테스트가 지운 것을 붙잡지 않는다.

### 고친 것마다 일부러 깨뜨려 확인했다

| 되돌린 것 | 실패한 테스트 |
| --- | --- |
| 404 와 장애 구분 제거 | 2 |
| `fromYmd` → `new Date(문자열)` (TZ 고정) | 2 |
| 삭제 확인 없이 바로 삭제 | 4 |

## 6. Preview 파괴 테스트

- [x] **새로고침 연타** — 목록 E2E 에서 10회 (기능 03)
- [x] **비로그인 URL 직접 접근** — `/receipts/:id` → `/login`. 위조 토큰 차단.
      비로그인 HTML 에 `수정하기`·`이 영수증 삭제` 0건
- [x] **없는 자원 접근** — 없는 id·숫자 아닌 id·남의 영수증 모두 같은 404 화면
- [ ] **Slow 3G** — 배포 URL 에서 미확인
- [ ] **실제 배포 화면** — 로컬 프로덕션 빌드까지만 확인했다

## 7. 남은 것

- **없는 영수증이 HTTP 200 이다.** 화면은 404 지만 상태 코드가 200 이다.
  `Suspense` 안에서 `notFound()` 를 부르면 헤더가 이미 나간 뒤라 바꿀 수 없다.
  프리렌더(`◐`)와 맞바꾼 것이다 — 로그인해야 보이는 화면이라 검색엔진이 올 일이
  없어 A 를 골랐다. 둘 다 원하면 미들웨어가 필요하다
- **테스트 계정에 영수증 124장**, 소프트 삭제분 별도. E2E 가 실행마다 늘린다
- **배포 URL 파괴 테스트** — Slow 3G, 실제 화면
- **`Snackbar.tsx` lint 에러 1건** — `react-hooks/set-state-in-effect`.
  기능 02 때부터 있던 것
- **페이지네이션** — 목록이 124장까지 늘었다. 기능 03 에서도 적었다
- **영수증 공개 링크** (기능 06) — 상세 화면을 재사용할 수 있다

# 06. 이메일 로그인 (로컬 로그인)

> 2026-12-07 · `feature/api/localLogin`, `feature/web/localLogin`

## 1. 요구사항

구글 로그인 외에 이메일·비밀번호로도 가입하고 들어올 수 있게 한다.

**왜 필요한가**: 포트폴리오로 보여줄 때 방문자가 자기 구글 계정을 연동하고
싶어 하지 않는다. Mogeum 지시 — "포폴에도 보여줄꺼라서 로컬로그인이 필요할
거같은데".

**완료 기준**: 배포된 화면에서 가입하고 로그인해 영수증을 쓸 수 있다.

### 데모 계정 대신 자체 인증을 고른 이유

"둘러보기 버튼 하나로 들어가는 데모 계정"도 제안했으나 Mogeum 선택은
자체 인증이었다 — "b가 필요하거야 그냥 로컬로그인". 인증을 직접 구현한 것을
보여주는 쪽이 포트폴리오로서 의미가 있다.

## 2. 의사결정

| 결정 사항 | 선택지 | 선택 | 이유 |
| --- | --- | --- | --- |
| 비밀번호 해싱 | `bcrypt` / `bcryptjs` / `crypto.scrypt` | **`bcrypt`** | Mogeum 선택. 네이티브 모듈이라 빌드가 필요하지만 가장 널리 쓰인다 |
| 같은 이메일 중복 | 계정 합치기 / 막기 | **막기** | 연동 로직을 두지 않는다. 구글 가입자면 그렇다고 알려준다 |
| 로그인 실패 메시지 | 이유별로 / 하나로 | **하나로** | 구분하면 어떤 이메일이 가입돼 있는지 알아낼 수 있다 |
| 토큰 → 쿠키 | `/auth/callback` 재사용 / 새 핸들러 | **새 핸들러** | 콜백은 리다이렉트라 토큰이 URL·히스토리에 남는다. 이메일은 본문으로 받을 수 있다 |
| 화면 구성 | 한 화면 탭 전환 / 분리 | **분리 (`/login`·`/signup`)** | Mogeum 선택 |
| 브라우저 기본 검증 | 그대로 / `noValidate` | **`noValidate`** | `type="email"` 을 두면 영어 말풍선이 뜬다. 모바일 키보드는 유지하고 검증만 끈다 |
| 비밀번호 보기 | 없음 / 토글 버튼 | **토글** | Mogeum 요청 |
| 로그인 길이 검증 | 가입과 같게 / 두지 않음 | **두지 않음** | 가입 규칙이 바뀌어도 기존 사용자가 못 들어오면 안 된다 |
| 테스트 계정 정리 | 쌓아둠 / 지움 | **지움** | Mogeum 지시. `DELETE /auth/dev-user` 를 두고 E2E 가 뒷정리한다 |

## 3. 구현

```
apps/api/
├── prisma/migrations/20261207122858_add_local_login/
│   └── ALTER TABLE users ADD passwordHash, googleId DROP NOT NULL
└── src/
    ├── auth/
    │   ├── dto/signup.dto.ts · login.dto.ts
    │   ├── auth.service.ts        + signup / loginWithPassword
    │   ├── auth.controller.ts     + POST signup·login, DELETE dev-user
    │   └── auth.live.spec.ts      실제 API 통합 6
    └── user/user.service.ts       + createWithPassword / verifyPassword
                                   / deleteLocalAccount

apps/web/app/
├── _libs/auth/cookie.ts           쿠키 설정 (콜백과 공유)
├── auth/session/route.ts          토큰 → httpOnly 쿠키
├── login/
│   ├── page.tsx · _model.ts · _api.ts · _hooks.ts
│   └── _components/AuthPaper · AuthField · LoginForm
└── signup/
    ├── page.tsx
    └── _components/SignupForm.tsx

apps/web/e2e/local-auth.spec.ts    E2E 13
```

### 스키마를 바꿔도 구글 로그인이 깨지지 않는다

```prisma
googleId     String?  @unique   // 이메일 가입자는 null
passwordHash String?            // 구글 가입자는 null
```

`googleId` 를 nullable 로 바꾸는 변경이라 적용 전에 `migrate diff` 로 SQL 을
먼저 확인했다. `DROP NOT NULL` 은 제약을 푸는 방향이라 기존 값에 영향이 없다.

적용 후 확인: 사용자 2명 모두 `googleId` 유지, 영수증 152개 그대로.
Mogeum 이 실제 구글 로그인으로 기존 계정 진입을 확인했고, 신규 가입 경로는
DB 에 흉내 내어 확인했다 — 기존 테스트가 `create` 를 검증하지 않고 있어서
테스트도 함께 추가했다.

### 실패 이유를 구분해 알려주지 않는다

```
없는 이메일    401 이메일 또는 비밀번호가 올바르지 않습니다
틀린 비밀번호  401 이메일 또는 비밀번호가 올바르지 않습니다
구글 전용 계정 401 이메일 또는 비밀번호가 올바르지 않습니다
```

구분하면 어떤 이메일이 가입돼 있는지 훑어서 알아낼 수 있다.
`verifyPassword` 는 셋 다 `null` 을 돌려주고 호출부가 한 메시지를 던진다.

### 메시지를 숨겼지만 시간이 드러냈다

메시지를 통일해도 **응답 시간으로 구분됐다.**

| | 수정 전 | 수정 후 |
| --- | --- | --- |
| 맞는 비밀번호 | 131 ms | 131.8 ms |
| 틀린 비밀번호 | 129 ms | 130.9 ms |
| **없는 계정** | **75 ms** | **136.2 ms** |

계정이 없으면 비교할 해시가 없어 bcrypt 를 건너뛰었다. 그 **56ms 차이로
가입자 명단을 뽑을 수 있다** — 이메일을 하나씩 넣어보고 130ms 면 가입된
계정, 75ms 면 없는 계정이다. 로그인 시도 제한이 없어 더 위험하다.

계정이 없을 때도 더미 해시와 한 번 비교해 비용을 똑같이 치르게 했다.

```ts
const DUMMY_HASH = bcrypt.hashSync('timing-attack-dummy', SALT_ROUNDS);

if (!user?.passwordHash) {
  await bcrypt.compare(password, DUMMY_HASH);  // 결과는 버린다
  return null;
}
```

**더미 해시는 같은 `SALT_ROUNDS` 로 만들어야 한다.** 비용이 다르면 시간도
달라져 방어가 되지 않는다.

구글 전용 계정도 같은 분기를 타므로 함께 막힌다.

### 토큰을 URL 에 싣지 않는다

구글은 리다이렉트라 `/auth/callback?token=...` 으로 받을 수밖에 없다.
이메일 로그인은 본문으로 받을 수 있어 `POST /auth/session` 을 따로 뒀다 —
주소창과 브라우저 히스토리에 토큰이 남지 않는다.

쿠키 설정값은 `_libs/auth/cookie.ts` 한 곳에 두고 콜백과 공유한다.
한쪽만 바뀌면 로그인 경로에 따라 세션 수명이 달라진다.

### 테스트 계정 삭제에 안전장치 두 겹

`DELETE /auth/dev-user` 는 E2E 뒷정리용이다.

| 겹 | 막는 것 |
| --- | --- |
| `NODE_ENV === 'production'` → 404 | 운영에서 토큰만 있으면 계정이 지워지는 것 |
| 구글 계정이면 403 | 실수로 운영 계정을 지우는 것 |

영수증은 `onDelete: Cascade` 로 함께 지워진다.

## 4. 성능 지표

로컬 프로덕션 빌드(`next build && next start`), 7회 중 중앙값.

| 항목 | 측정값 | 비고 |
| --- | --- | --- |
| `GET /login` | 1.3 ms | `○` 완전 정적 |
| `GET /signup` | 0.9 ms | `○` 완전 정적 |
| `POST /api/auth/signup` | 315.6 ms | bcrypt 해싱(cost 10) + INSERT |
| `POST /api/auth/login` 성공 | 130.2 ms | bcrypt 비교 + SELECT |
| `POST /api/auth/login` 틀린 비밀번호 | 130.9 ms | 성공과 같다 |
| `POST /api/auth/login` 없는 계정 | 136.2 ms | 더미 해시 비교로 시간을 맞춘다 |
| `POST /auth/session` | 1.2 ms | 쿠키만 심는다 |
| HTML `/login` | 14,373 bytes | |
| HTML `/signup` | 14,466 bytes | |

두 화면 모두 `○`(완전 정적)이다. 사용자 데이터를 서버에서 읽지 않으므로
PPR 조차 필요 없다.

**가입이 로그인의 2.4배**인 것은 bcrypt 특성이다. 해싱은 느리게 설계돼 있고
cost 10 이면 한 번에 약 150~200ms 다. 로그인도 같은 비용을 치르지만 가입은
INSERT 가 더 붙는다.

## 5. 테스트

**단위 273개** (web 192 / api 81) 전부 통과. 이 기능에서 추가한 것:

| 파일 | 수 | 커버한 엣지케이스 |
| --- | --- | --- |
| `user.service.spec.ts` | 17 | 평문 저장 금지, 이메일 소문자 정규화, **타이밍 방어**(없는 계정도 bcrypt 호출, 실제 시간 비교). **권한 없음**: 구글 전용 계정 로그인 차단, 구글 계정 삭제 차단. **에러 응답**: 중복 이메일. **빈 데이터**: 없는 계정 |
| `auth.controller.spec.ts` | 2 | **권한 없음**: 운영에서 `dev-user` 404 |
| `login/__tests__/model.test.ts` | 21 | **빈 데이터**·**경계값**(8자·72자·20자)·이메일 형식. 백엔드 DTO 와 숫자가 같은지 |
| `login/__tests__/LoginForm.test.tsx` | 9 | 전송 내용, 보내는 중 잠금, 구글 경로 유지 |
| `login/__tests__/AuthField.test.tsx` | 7 | 비밀번호 보기 토글, `aria-pressed` |
| `signup/__tests__/SignupForm.test.tsx` | 11 | `autocomplete="new-password"`, 길이 검증 |

**실제 API 통합 6개** (`auth.live.spec.ts`, 서버 꺼져 있으면 자동 skip)
— 계정 삭제 전 과정과 구글 계정 보호를 실제 DB 로 확인했다.

**E2E 49개** 전부 통과 (`local-auth.spec.ts` 13개 추가).
화면에서 가입 → 로그인 → 영수증 작성까지 이어지는지 본다.

### 고친 것마다 일부러 깨뜨려 확인했다

| 되돌린 것 | 실패한 테스트 |
| --- | --- |
| 비밀번호를 평문으로 저장 | 1 |
| 구글 전용 계정도 로그인 통과 | 1 |
| 구글 계정 삭제 보호 제거 | 1 |
| `dev-user` 운영 차단 제거 | 1 |
| 없는 계정의 더미 해시 비교 제거 | 3 |

## 6. Preview 파괴 테스트

- [x] **비로그인 URL 직접 접근** — 보호된 경로 전부 `/login` 으로.
      비로그인 HTML 에 `님의 노트`·`로그아웃` 0건
- [x] **잘못된 입력** — 이메일 형식·짧은 비밀번호·이름 없음·모르는 필드 전부 400
- [x] **중복 가입** — 409, 구글 가입자면 그렇다고 알려준다
- [x] **구글 로그인 회귀** — 기존 계정 로그인(Mogeum 직접), 신규 가입 경로(DB 확인)
- [ ] **Slow 3G** — 배포 URL 에서 미확인
- [ ] **실제 배포 화면** — 로컬 프로덕션 빌드까지만 확인했다

## 7. 남은 것

- **비밀번호 재설정이 없다.** 잊으면 들어올 수 없다. 메일 발송이 필요해
  이번 범위에서 뺐다
- **이메일 인증이 없다.** 아무 주소로나 가입된다
- **로그인 시도 제한이 없다.** 비밀번호를 무한히 넣어볼 수 있다
- **배포 URL 파괴 테스트** — Slow 3G, 실제 화면
- **`Snackbar.tsx` lint 에러 1건** — 기능 02 때부터 있던 것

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

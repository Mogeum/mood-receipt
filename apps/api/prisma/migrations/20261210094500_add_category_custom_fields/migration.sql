-- 카테고리별 커스텀 필드.
-- 책의 "읽은 기간"(endedAt)과 카페의 "메뉴"(menu)를 받는다.
-- 둘 다 nullable 이라 기존 영수증에 영향이 없다 — null 이면 지금과 똑같이 동작한다.

-- AlterTable
ALTER TABLE "receipts" ADD COLUMN     "endedAt" DATE,
ADD COLUMN     "menu" TEXT;

-- 기간 역순 차단: 종료일이 시작일보다 앞설 수 없다.
-- endedAt 이 NULL 이면 CHECK 는 UNKNOWN 이 되어 통과한다 (기존 행 전부 해당).
-- 같은 날(=)은 허용한다 — 하루 만에 읽은 책도 기간으로 적을 수 있다.
ALTER TABLE "receipts" ADD CONSTRAINT "receipts_ended_after_viewed_check"
  CHECK ("endedAt" IS NULL OR "endedAt" >= "viewedAt");

-- 카페 카테고리 추가. 시드와 같은 값이며, 시드를 돌리지 않는 환경(운영)에서도
-- 카테고리가 생기도록 마이그레이션에 넣는다.
-- order 5 는 기존 4개(영화1·전시2·책3·공연4) 다음이다.
INSERT INTO "categories" ("slug", "name", "order")
VALUES ('cafe', '카페', 5)
ON CONFLICT ("slug") DO NOTHING;

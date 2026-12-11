-- 책 저자(필수)와 카페 메뉴 품목.

-- 1) menu 문자열 칸을 버리고 품목 테이블로 간다.
--    적용 시점에 값이 있는 행은 0건이었다 (문자열로는 수량을 표현할 수 없어
--    화면에 그리지 않은 채 두었다).
ALTER TABLE "receipts" DROP COLUMN "menu";

-- 2) 저자. NOT NULL 로 두어 컬럼이 항상 존재하게 한다.
--    "책일 때만 필수" 는 DB 로 표현하지 않는다 — categoryId 를 SQL 에 박으면
--    환경마다 id 가 달라 제약이 조용히 깨진다. 화면과 API 가 판단한다.
ALTER TABLE "receipts" ADD COLUMN "author" TEXT NOT NULL DEFAULT '';

-- 기존 행을 통과시키기 위한 기본값은 여기서 뗀다.
-- 남겨두면 저자를 빼먹은 요청이 조용히 빈 문자열로 저장된다.
ALTER TABLE "receipts" ALTER COLUMN "author" DROP DEFAULT;

-- 3) 영수증 품목. 가격은 두지 않는다 — 문화 기록이지 가계부가 아니다.
CREATE TABLE "menu_items" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "order" INTEGER NOT NULL DEFAULT 0,
    "receiptId" INTEGER NOT NULL,

    CONSTRAINT "menu_items_pkey" PRIMARY KEY ("id")
);

-- 한 영수증의 품목을 순서대로 읽는다
CREATE INDEX "menu_items_receiptId_order_idx" ON "menu_items"("receiptId", "order");

-- 영수증이 지워지면 품목도 함께 지워진다
ALTER TABLE "menu_items" ADD CONSTRAINT "menu_items_receiptId_fkey"
  FOREIGN KEY ("receiptId") REFERENCES "receipts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- 수량은 1 이상이다. 0개 마신 메뉴를 적을 이유가 없고,
-- 음수는 합계를 망친다 (별점 CHECK 와 같은 방식으로 DB 에서도 막는다)
ALTER TABLE "menu_items" ADD CONSTRAINT "menu_items_quantity_positive_check"
  CHECK ("quantity" >= 1);

-- 품목명이 공백만인 줄을 막는다. 빈 줄은 품목이 아니다
ALTER TABLE "menu_items" ADD CONSTRAINT "menu_items_name_not_blank_check"
  CHECK (btrim("name") <> '');

import type {
  CategorySlug,
  Receipt as ReceiptModel,
} from "@mood-receipt/types";
import {
  categoryLabel,
  dateLabel,
  formatPeriod,
  placeLabel,
  receiptNo,
  reviewQuote,
  starWidth,
} from "@/app/notes/_model";

/**
 * 카테고리별 테이프 색. 종이(#f2ede4)는 전부 같고 테이프로만 구분한다.
 *
 * 종이에 알파 .72 로 얹힌 색끼리 가장 가까운 쌍이 전시↔책(22.8)이다.
 * 색을 바꿀 때는 기존 색들과의 거리를 함께 본다 — 가까우면 목록에서 섞인다.
 *
 * CategorySlug 로 키를 묶어 카테고리가 늘면 컴파일에서 잡히게 한다.
 */
export const TAPE: Record<CategorySlug, string> = {
  movie: "rgba(190,110,90,.72)",
  exhibition: "rgba(70,110,200,.72)",
  book: "rgba(80,140,135,.72)",
  performance: "rgba(170,120,180,.72)",
  cafe: "rgba(95,70,55,.72)",
};

/** 목록 카드에 보여줄 품목 줄 수. 많이 담으면 카드가 길어진다 */
const MENU_PREVIEW = 3;

const BARCODE =
  "repeating-linear-gradient(90deg,#111 0 1px,transparent 1px 2px,#111 2px 4px,transparent 4px 6px,#111 6px 7px,transparent 7px 10px,#111 10px 12px,transparent 12px 13px,#111 13px 15px,transparent 15px 18px,#111 18px 19px,transparent 19px 21px)";

/** 위아래 톱니 절취선. 종이를 찢어낸 자리 */
const TEETH =
  "polygon(0 0,4% 100%,8% 0,12% 100%,16% 0,20% 100%,24% 0,28% 100%,32% 0,36% 100%,40% 0,44% 100%,48% 0,52% 100%,56% 0,60% 100%,64% 0,68% 100%,72% 0,76% 100%,80% 0,84% 100%,88% 0,92% 100%,96% 0,100% 100%)";

/**
 * 영수증 한 장.
 *
 * 높이를 420px 로 고정한다. 칸마다 높이가 다르면 그리드가 어긋나 보인다.
 * 넘치는 글은 자르고 … 을 붙인다 — 제목 2줄, 감상 5줄.
 */
const Receipt = ({ receipt }: { receipt: ReceiptModel }) => {
  const tape = TAPE[receipt.category.slug];

  return (
    <article className="relative flex h-full min-h-[420px] w-full flex-col bg-[#f2ede4] px-[17px] pb-4 pt-[26px] font-mono shadow-[1px_2px_12px_rgba(0,0,0,0.18)]">
      {/* 위 절취선 */}
      <span
        className="absolute -top-[5px] left-0 right-0 h-[5px] bg-[#f2ede4]"
        aria-hidden
        style={{ clipPath: TEETH, transform: "scaleY(-1)" }}
      />

      {/* 테이프 */}
      <span
        className="absolute -top-[9px] left-1/2 z-[5] h-[19px] w-[62px] -translate-x-1/2 -rotate-[1.5deg] border border-black/10"
        aria-hidden
        style={{ background: tape }}
      />

      {!receipt.isPublic && (
        <span className="absolute right-[10px] top-[8px] text-[8px] tracking-[0.08em] text-[#8d8577]">
          ● 비공개
        </span>
      )}

      <div className="flex justify-between border-b border-[#333] pb-2 text-[8px] uppercase tracking-[0.18em] text-[#555]">
        <span>{categoryLabel(receipt.category.slug)}</span>
        <span>{receiptNo(receipt.id)}</span>
      </div>

      <div className="mt-3 flex flex-col items-center">
        <b className="text-[13px] tracking-[0.12em] text-[#111]">MOOD RECEIPT</b>
        <span className="text-[8px] tracking-[0.1em] text-[#666]">
          문화 영수증
        </span>
      </div>

      <div className="my-[10px] border-t-2 border-[#222]" />

      {/* 제목 2줄까지. min-height 로 한 줄짜리 제목도 자리를 지킨다 */}
      <h2
        className="min-h-[2.8em] overflow-hidden text-[13px] font-bold leading-[1.4] text-[#111]"
        style={{ display: "-webkit-box", WebkitBoxOrient: "vertical", WebkitLineClamp: 2 }}
      >
        {receipt.title}
      </h2>

      <div className="my-[10px] border-t border-dashed border-[#888]" />

      <dl className="flex flex-col gap-[2px] text-[10.5px] text-[#333]">
        {/* 칸 이름과 값이 카테고리를 따라간다 — 책은 기간, 카페는 방문일 */}
        <div className="flex justify-between gap-2 py-[3px]">
          <dt className="shrink-0 text-[#555]">
            {dateLabel(receipt.category.slug)}
          </dt>
          {/* 기간은 "11.20 ~ 12.01 (12일)" 이라 길어져 줄바꿈을 허용한다 */}
          <dd className="min-w-0 text-right">
            {formatPeriod(receipt.viewedAt, receipt.endedAt)}
          </dd>
        </div>
        {/*
          저자는 책에만 있다. 영화·전시에서는 빈 문자열이라 칸을 두지 않는다 —
          두면 모든 영수증이 빈 줄을 하나씩 들고 있게 된다.
        */}
        {receipt.author && (
          <div className="flex justify-between gap-2 py-[3px]">
            <dt className="shrink-0 text-[#555]">저자</dt>
            <dd className="min-w-0 max-w-[62%] truncate text-right">
              {receipt.author}
            </dd>
          </div>
        )}
        <div className="flex justify-between gap-2 py-[3px]">
          <dt className="shrink-0 text-[#555]">장소</dt>
          {/* 긴 장소명은 한 줄로 자른다. min-w-0 이 없으면 flex 가 줄이지 않는다 */}
          <dd className="min-w-0 max-w-[62%] truncate text-right">
            {placeLabel(receipt.place)}
          </dd>
        </div>
        <div className="flex items-center justify-between gap-2 py-[3px]">
          <dt className="shrink-0 text-[#555]">별점</dt>
          <dd>
            {/* 반 칸은 글리프를 섞지 않는다 — 폰트에 없으면 폭이 흔들린다 */}
            <span
              className="relative inline-block text-[11px] leading-none tracking-[2px] text-[#cfc7b8]"
              role="img"
              aria-label={`별점 ${receipt.rating}점`}
            >
              ★★★★★
              <i
                className="absolute left-0 top-0 overflow-hidden not-italic text-[#111]"
                style={{ width: starWidth(receipt.rating) }}
                aria-hidden
              >
                ★★★★★
              </i>
            </span>
          </dd>
        </div>
      </dl>

      {/*
        카페 품목. 실제 영수증처럼 줄마다 하나씩 찍는다.
        없으면 영역 자체를 두지 않는다 — 카페가 아닌 영수증은 이 자리가 없다.
        많이 담으면 카드가 길어지므로 3줄까지만 보이고 나머지는 수로 접는다.
      */}
      {receipt.menuItems.length > 0 && (
        <>
          <div className="my-[10px] border-t border-dashed border-[#888]" />
          <ul className="flex flex-col gap-[1px] text-[10.5px] text-[#333]">
            {receipt.menuItems.slice(0, MENU_PREVIEW).map((item) => (
              <li key={item.id} className="flex justify-between gap-2">
                <span className="min-w-0 truncate">{item.name}</span>
                <span className="shrink-0 text-[#555]">× {item.quantity}</span>
              </li>
            ))}
            {receipt.menuItems.length > MENU_PREVIEW && (
              <li className="text-right text-[9.5px] text-[#8d8577]">
                외 {receipt.menuItems.length - MENU_PREVIEW}종
              </li>
            )}
          </ul>
        </>
      )}

      <div className="my-[10px] border-t border-dashed border-[#888]" />

      {/* 감상 5줄까지. height 고정이라 짧은 감상도 같은 자리를 쓴다 */}
      <p
        className="h-[9em] overflow-hidden text-[10.5px] italic leading-[1.8] text-[#444]"
        style={{ display: "-webkit-box", WebkitBoxOrient: "vertical", WebkitLineClamp: 5 }}
      >
        {reviewQuote(receipt.review)}
      </p>

      <div className="mt-auto">
        <div className="my-[10px] border-t-2 border-[#222]" />
        <div
          className="mx-auto h-[30px] w-[85%] opacity-85"
          aria-hidden
          style={{ background: BARCODE }}
        />
        <div className="mt-[5px] text-center text-[7.5px] uppercase tracking-[0.2em] text-[#777]">
          MOOD RECEIPT
        </div>
      </div>

      {/* 아래 절취선 */}
      <span
        className="absolute -bottom-[5px] left-0 right-0 h-[5px] bg-[#f2ede4]"
        aria-hidden
        style={{ clipPath: TEETH }}
      />
    </article>
  );
};

export default Receipt;

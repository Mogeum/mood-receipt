import Link from "next/link";

/** 아래가 들쭉날쭉 찢긴 가장자리. 위 톱니(절취선)와 달리 불규칙하다 */
const TORN =
  "polygon(0 0,6% 60%,11% 20%,19% 85%,26% 35%,33% 95%,41% 30%,48% 70%,55% 25%,63% 90%,70% 40%,78% 75%,85% 30%,92% 80%,100% 45%,100% 0)";

/** 위쪽 절취선. 카드·폼과 같은 모양 */
const TEETH =
  "polygon(0 0,4% 100%,8% 0,12% 100%,16% 0,20% 100%,24% 0,28% 100%,32% 0,36% 100%,40% 0,44% 100%,48% 0,52% 100%,56% 0,60% 100%,64% 0,68% 100%,72% 0,76% 100%,80% 0,84% 100%,88% 0,92% 100%,96% 0,100% 100%)";

/**
 * 영수증 상세에서 notFound() 가 불릴 때 뜬다.
 * 없는 id, 남의 영수증, 지워진 영수증 전부 여기로 온다 —
 * 백엔드가 셋을 구분해 주지 않으므로 화면도 구분하지 않는다.
 */
const ReceiptNotFound = () => (
  <div className="flex min-h-dvh w-full items-center justify-center px-5 py-16">
    <div className="relative w-full max-w-[300px] -rotate-[0.6deg] bg-[#f2ede4] px-5 pb-5 pt-[26px] font-mono shadow-[1px_2px_12px_rgba(0,0,0,0.18)]">
      <span
        className="absolute -top-[5px] left-0 right-0 h-[5px] bg-[#f2ede4]"
        aria-hidden
        style={{ clipPath: TEETH, transform: "scaleY(-1)" }}
      />
      {/* 카테고리가 없으므로 회색 테이프 */}
      <span
        className="absolute -top-[9px] left-1/2 z-[5] h-[19px] w-[62px] -translate-x-1/2 -rotate-[1.5deg] border border-black/10 bg-[rgba(140,135,128,0.6)]"
        aria-hidden
      />

      <div className="flex justify-between border-b border-[#333] pb-2 text-[8px] uppercase tracking-[0.18em] text-[#555]">
        <span>MOOD RECEIPT</span>
        <span>VOID</span>
      </div>

      <div className="mt-[14px] text-center">
        <b className="block text-[13px] tracking-[0.12em] text-[#111]">
          MOOD RECEIPT
        </b>
        <span className="text-[8px] tracking-[0.1em] text-[#666]">
          문화 영수증
        </span>
      </div>

      <div className="my-[10px] border-t-2 border-[#222]" />

      <div className="py-[14px] text-center">
        <span className="inline-block -rotate-[7deg] border-[1.5px] border-[#b05a4a] px-3 py-1 text-[9px] tracking-[0.2em] text-[#b05a4a] opacity-75">
          NOT FOUND
        </span>
        <h1 className="mt-[14px] text-[14px] font-bold tracking-[0.02em] text-[#111]">
          영수증을 찾을 수 없습니다
        </h1>
        <p className="mt-[10px] text-[10.5px] leading-[1.8] text-[#666]">
          지워졌거나 주소가 잘못되었습니다.
        </p>
      </div>

      <div className="my-[10px] border-t border-dashed border-[#888]" />

      <Link
        href="/notes"
        className="block w-full bg-[#111] p-[11px] text-center text-[10.5px] uppercase tracking-[0.18em] text-[#f2ede4]"
      >
        내 노트로
      </Link>

      {/* 찢긴 아래 */}
      <span
        className="absolute -bottom-[14px] left-0 right-0 h-[14px] bg-[#f2ede4]"
        aria-hidden
        style={{ clipPath: TORN }}
      />
    </div>
  </div>
);

export default ReceiptNotFound;

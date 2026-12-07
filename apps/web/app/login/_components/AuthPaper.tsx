import type { ReactNode } from "react";

/** 위아래 절취선. 카드·폼과 같은 모양 */
const TEETH =
  "polygon(0 0,4% 100%,8% 0,12% 100%,16% 0,20% 100%,24% 0,28% 100%,32% 0,36% 100%,40% 0,44% 100%,48% 0,52% 100%,56% 0,60% 100%,64% 0,68% 100%,72% 0,76% 100%,80% 0,84% 100%,88% 0,92% 100%,96% 0,100% 100%)";

const BARCODE =
  "repeating-linear-gradient(90deg,#111 0 1px,transparent 1px 2px,#111 2px 4px,transparent 4px 6px,#111 6px 7px,transparent 7px 10px,#111 10px 12px,transparent 12px 13px,#111 13px 15px,transparent 15px 18px,#111 18px 19px,transparent 19px 21px)";

/**
 * 로그인·가입이 함께 쓰는 영수증 종이.
 *
 * 두 화면이 같은 모양이어야 해서 바깥 껍데기를 공유한다 —
 * 한쪽만 고치면 오갈 때 종이가 바뀌어 보인다.
 */
const AuthPaper = ({
  mark,
  children,
}: {
  /** 머리글 오른쪽 표시. LOGIN / SIGN UP */
  mark: string;
  children: ReactNode;
}) => (
  <main className="flex min-h-dvh w-full items-center justify-center px-5 py-16">
    <div className="relative w-full max-w-[20em] -rotate-[0.5deg] bg-[#f2ede4] px-[1.4em] pb-[1.4em] pt-[1.6em] font-mono text-[16px] shadow-[1px_2px_12px_rgba(0,0,0,0.18)]">
      <span
        className="absolute -top-[5px] left-0 right-0 h-[5px] bg-[#f2ede4]"
        aria-hidden
        style={{ clipPath: TEETH, transform: "scaleY(-1)" }}
      />
      <span
        className="absolute -top-[0.7em] left-1/2 z-[5] h-[1.5em] w-[4.5em] -translate-x-1/2 -rotate-[1.5deg] border border-black/10 bg-[rgba(70,110,200,0.72)]"
        aria-hidden
      />

      <div className="flex justify-between border-b border-[#333] pb-[0.5em] text-[0.5em] uppercase tracking-[0.18em] text-[#555]">
        <span>MOOD RECEIPT</span>
        <span>{mark}</span>
      </div>

      <div className="mb-[0.3em] mt-[0.9em] text-center">
        <b className="block text-[0.88em] tracking-[0.12em]">MOOD RECEIPT</b>
        <span className="text-[0.5em] tracking-[0.1em] text-[#666]">
          문화 영수증
        </span>
      </div>

      {children}

      <div
        className="mx-auto mb-[0.3em] mt-[1.1em] h-[1.6em] w-[85%] opacity-85"
        aria-hidden
        style={{ background: BARCODE }}
      />
      <div className="text-center text-[0.47em] uppercase tracking-[0.2em] text-[#777]">
        MOOD RECEIPT
      </div>

      <span
        className="absolute -bottom-[5px] left-0 right-0 h-[5px] bg-[#f2ede4]"
        aria-hidden
        style={{ clipPath: TEETH }}
      />
    </div>
  </main>
);

export default AuthPaper;

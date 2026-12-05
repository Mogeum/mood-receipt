import Link from "next/link";

/**
 * 영수증이 한 장도 없을 때.
 *
 * 백엔드 장애와 구분해서 쓴다 — 못 불러온 것을 "비어 있다"고 말하면
 * 사용자가 자기 기록이 사라진 줄 안다.
 */
const EmptyNote = () => (
  <div className="flex flex-col items-center gap-4 border border-dashed border-neutral-300 px-8 py-20 text-center">
    <p className="font-mono text-sm tracking-[0.1em] text-neutral-400">
      아직 비어 있어요
    </p>
    <p className="text-sm text-neutral-500">
      첫 영수증을 발행해 기록을 시작해보세요.
    </p>
    <Link
      href="/receipts/new"
      className="mt-2 border border-neutral-800 px-4 py-2 text-xs transition hover:bg-neutral-100"
    >
      영수증 작성
    </Link>
  </div>
);

export default EmptyNote;

"use client";

/**
 * ★ 를 깔고 채움 별을 width 로 잘라 덮는다.
 * 글리프를 바꾸면(☆ ⯪ ★) 폰트에 없는 반쪽 별에서 글자 폭이 달라져 레이아웃이 밀린다.
 */
const StarRating = ({
  value,
  onChange,
  readOnly = false,
}: {
  value: number;
  onChange: (next: number) => void;
  readOnly?: boolean;
}) => {
  const pick = (clientX: number, box: DOMRect) => {
    const ratio = (clientX - box.left) / box.width;
    const next = Math.ceil(ratio * 10) / 2;
    onChange(Math.max(0, Math.min(5, next)));
  };

  return (
    <div className="flex items-center">
      <span
        role="slider"
        aria-label="별점"
        aria-valuemin={0}
        aria-valuemax={5}
        aria-valuenow={value}
        aria-readonly={readOnly || undefined}
        tabIndex={readOnly ? -1 : 0}
        onClick={(e) => {
          if (readOnly) return;
          pick(e.clientX, e.currentTarget.getBoundingClientRect());
        }}
        onKeyDown={(e) => {
          if (readOnly) return;
          if (e.key === "ArrowLeft") onChange(Math.max(0, value - 0.5));
          if (e.key === "ArrowRight") onChange(Math.min(5, value + 0.5));
        }}
        className={`relative inline-block select-none font-mono text-[1.36em] leading-none tracking-[0.13em] ${
          readOnly ? "cursor-default" : "cursor-pointer"
        }`}
      >
        <span className="text-[#cfc7b8]">★★★★★</span>
        <span
          className="pointer-events-none absolute left-0 top-0 overflow-hidden whitespace-nowrap text-[#111]"
          style={{ width: `${(value / 5) * 100}%` }}
        >
          ★★★★★
        </span>
      </span>
      <span className="ml-[0.5em] font-mono text-[0.8em] text-[#888]">{value}</span>
    </div>
  );
};

export default StarRating;

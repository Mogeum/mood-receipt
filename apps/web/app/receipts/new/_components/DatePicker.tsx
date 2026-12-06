"use client";

import { useEffect, useRef, useState } from "react";
import {
  formatDateLabel,
  isSameDay,
  startOfToday,
} from "../_model";

const DOW = ["일", "월", "화", "수", "목", "금", "토"];
const YEAR_SPAN = 30;
const pad = (n: number) => String(n).padStart(2, "0");

/** 네이티브 input[type=date] 의 피커는 CSS 로 바꿀 수 없어 직접 그린다 */
const DatePicker = ({
  value,
  onChange,
  readOnly = false,
}: {
  value: Date;
  onChange: (next: Date) => void;
  readOnly?: boolean;
}) => {
  const today = startOfToday();
  const [open, setOpen] = useState(false);
  const [pickOpen, setPickOpen] = useState(false);
  const [viewY, setViewY] = useState(value.getFullYear());
  const [viewM, setViewM] = useState(value.getMonth());
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    const onDocClick = (e: MouseEvent) => {
      if (!(e.target instanceof Node)) return;
      if (boxRef.current?.contains(e.target)) return;
      setOpen(false);
      setPickOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        setPickOpen(false);
      }
    };

    document.addEventListener("click", onDocClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("click", onDocClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const moveMonth = (delta: number) => {
    const next = new Date(viewY, viewM + delta, 1);
    setViewY(next.getFullYear());
    setViewM(next.getMonth());
  };

  // 그 달 1일이 속한 주의 일요일부터 6주를 그린다
  const first = new Date(viewY, viewM, 1);
  const start = new Date(viewY, viewM, 1 - first.getDay());
  const days = Array.from({ length: 42 }, (_, i) =>
    new Date(start.getFullYear(), start.getMonth(), start.getDate() + i),
  );

  const years = Array.from(
    { length: YEAR_SPAN },
    (_, i) => today.getFullYear() - i,
  );

  return (
    <div ref={boxRef} className="relative flex-1">
      <button
        type="button"
        disabled={readOnly}
        onClick={() => setOpen((v) => !v)}
        className="w-full border-b border-dotted border-[#c3bcb0] py-[0.15em] text-right font-mono leading-relaxed text-[#111] hover:border-[#111]"
      >
        {formatDateLabel(value)}
      </button>

      {open && (
        <div className="absolute right-0 top-[calc(100%+0.5em)] z-50 w-[16em] border border-[#2a2724] bg-[#f7f3eb] px-[0.8em] pb-[0.85em] pt-[0.7em] text-[14px] shadow-[0_6px_20px_rgba(0,0,0,0.22)]">
          <div className="mb-[0.6em] flex items-center justify-between border-b border-[#2a2724] pb-[0.5em]">
            <button
              type="button"
              aria-label="이전 달"
              onClick={() => moveMonth(-1)}
              className="h-[1.5em] w-[1.5em] border border-[#b8b0a3] font-mono text-[0.85em] leading-none text-[#4a453e] hover:border-[#1d1b19] hover:bg-[#1d1b19] hover:text-[#f7f3eb]"
            >
              &lt;
            </button>
            <button
              type="button"
              onClick={() => setPickOpen((v) => !v)}
              className="px-[0.4em] py-[0.15em] font-mono text-[0.78em] font-bold tracking-[0.14em] text-[#1d1b19] hover:bg-[#1d1b19] hover:text-[#f7f3eb]"
            >
              {viewY} · {pad(viewM + 1)} ▾
            </button>
            <button
              type="button"
              aria-label="다음 달"
              onClick={() => moveMonth(1)}
              className="h-[1.5em] w-[1.5em] border border-[#b8b0a3] font-mono text-[0.85em] leading-none text-[#4a453e] hover:border-[#1d1b19] hover:bg-[#1d1b19] hover:text-[#f7f3eb]"
            >
              &gt;
            </button>
          </div>

          {pickOpen && (
            <div>
              <div className="mb-[0.4em] mt-[0.15em] font-mono text-[0.58em] tracking-[0.14em] text-[#8a8278]">
                연도
              </div>
              <div className="mb-[0.7em] grid max-h-[8.5em] grid-cols-4 gap-[0.12em] overflow-y-auto">
                {years.map((y) => (
                  <PickButton
                    key={y}
                    label={String(y)}
                    selected={y === viewY}
                    onClick={() => {
                      setViewY(y);
                      // 미래 달로 넘어가면 이번 달로 당긴다
                      if (y === today.getFullYear() && viewM > today.getMonth()) {
                        setViewM(today.getMonth());
                      }
                    }}
                  />
                ))}
              </div>
              <div className="mb-[0.4em] font-mono text-[0.58em] tracking-[0.14em] text-[#8a8278]">
                월
              </div>
              <div className="grid grid-cols-4 gap-[0.12em]">
                {Array.from({ length: 12 }, (_, m) => (
                  <PickButton
                    key={m}
                    label={pad(m + 1)}
                    selected={m === viewM}
                    disabled={
                      viewY === today.getFullYear() && m > today.getMonth()
                    }
                    onClick={() => {
                      setViewM(m);
                      setPickOpen(false);
                    }}
                  />
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-7 gap-px">
            {DOW.map((d, i) => (
              <div
                key={d}
                className={`py-[0.2em] pb-[0.35em] text-center font-mono text-[0.58em] tracking-[0.1em] ${
                  i === 0 ? "text-[#a8615c]" : "text-[#8a8278]"
                }`}
              >
                {d}
              </div>
            ))}

            {days.map((d) => {
              const outside = d.getMonth() !== viewM;
              const future = d > today;
              const selected = isSameDay(d, value);

              return (
                <button
                  key={d.getTime()}
                  type="button"
                  disabled={future}
                  onClick={() => {
                    onChange(d);
                    setViewY(d.getFullYear());
                    setViewM(d.getMonth());
                    setOpen(false);
                    setPickOpen(false);
                  }}
                  className={[
                    "h-[1.85em] font-mono text-[0.8em]",
                    selected
                      ? "bg-[#1d1b19] text-[#f7f3eb]"
                      : future
                        ? "cursor-default text-[#d2cbc0]"
                        : outside
                          ? "text-[#c5bdb1] hover:bg-[#e3dcd0]"
                          : "text-[#2a2724] hover:bg-[#e3dcd0]",
                    isSameDay(d, today) ? "underline underline-offset-2" : "",
                  ].join(" ")}
                >
                  {d.getDate()}
                </button>
              );
            })}
          </div>

          <div className="mt-[0.6em] flex justify-between border-t border-dashed border-[#a9a195] pt-[0.5em]">
            <button
              type="button"
              onClick={() => {
                onChange(today);
                setViewY(today.getFullYear());
                setViewM(today.getMonth());
                setOpen(false);
                setPickOpen(false);
              }}
              className="font-mono text-[0.7em] tracking-[0.1em] text-[#5c564d] hover:text-[#1d1b19] hover:underline"
            >
              오늘
            </button>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                setPickOpen(false);
              }}
              className="font-mono text-[0.7em] tracking-[0.1em] text-[#5c564d] hover:text-[#1d1b19] hover:underline"
            >
              닫기
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

const PickButton = ({
  label,
  selected,
  disabled,
  onClick,
}: {
  label: string;
  selected: boolean;
  disabled?: boolean;
  onClick: () => void;
}) => (
  <button
    type="button"
    disabled={disabled}
    onClick={onClick}
    className={[
      "border py-[0.45em] font-mono text-[0.78em]",
      selected
        ? "border-[#1d1b19] bg-[#1d1b19] text-[#f7f3eb]"
        : disabled
          ? "cursor-default border-[#eae4da] text-[#cfc7bb]"
          : "border-[#ddd6ca] text-[#2a2724] hover:bg-[#e3dcd0]",
    ].join(" ")}
  >
    {label}
  </button>
);

export default DatePicker;

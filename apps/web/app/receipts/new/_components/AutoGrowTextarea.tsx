"use client";

import { useEffect, useRef } from "react";

/** 내용만큼 높이가 늘어난다. 스크롤바 대신 영수증이 길어진다 */
const AutoGrowTextarea = ({
  value,
  onChange,
  allowEnter = false,
  className = "",
  ...rest
}: {
  value: string;
  onChange: (next: string) => void;
  allowEnter?: boolean;
  className?: string;
  placeholder?: string;
  maxLength?: number;
  readOnly?: boolean;
  "aria-label"?: string;
}) => {
  const ref = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);

  return (
    <textarea
      ref={ref}
      rows={1}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={(e) => {
        if (!allowEnter && e.key === "Enter") e.preventDefault();
      }}
      className={`w-full resize-none overflow-hidden border-0 bg-transparent py-[0.15em] font-mono text-[#111] outline-none placeholder:text-[#b9b1a4] ${className}`}
      {...rest}
    />
  );
};

export default AutoGrowTextarea;

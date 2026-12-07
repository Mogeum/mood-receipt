"use client";

import { useId, useState } from "react";

/**
 * 영수증 안의 한 줄 입력.
 *
 * 작성 화면의 `라벨 ···· 값` 모양을 그대로 쓴다. 치수는 전부 em 이라
 * 바깥 컨테이너의 font-size 하나로 종이와 글자가 함께 커진다.
 */
const AuthField = ({
  label,
  type = "text",
  value,
  onChange,
  placeholder,
  autoComplete,
  disabled,
}: {
  label: string;
  type?: "text" | "email" | "password";
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  autoComplete?: string;
  disabled?: boolean;
}) => {
  const id = useId();
  const [revealed, setRevealed] = useState(false);

  const isPassword = type === "password";
  // 보기를 켜면 평문으로 바꾼다. type 자체를 갈아끼운다
  const inputType = isPassword && revealed ? "text" : type;

  return (
    // label 로 감싸지 않는다 — 안에 버튼을 두면 버튼 클릭이 입력 포커스로 샌다
    <div className="flex items-center gap-[0.7em] py-[0.35em] text-[0.69em] text-[#333]">
      <label htmlFor={id} className="w-[4.2em] shrink-0 text-[#555]">
        {label}
      </label>

      <div className="flex min-w-0 flex-1 items-center gap-[0.4em] border-b border-dotted border-[#c3bcb0] focus-within:border-[#111]">
        <input
          id={id}
          type={inputType}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          autoComplete={autoComplete}
          disabled={disabled}
          className="min-w-0 flex-1 border-0 bg-transparent py-[0.2em] font-mono text-[1em] leading-relaxed text-[#111] outline-none placeholder:text-[#bdb6aa] disabled:opacity-60"
        />

        {isPassword && (
          <button
            type="button"
            onClick={() => setRevealed((v) => !v)}
            disabled={disabled}
            aria-label={revealed ? "비밀번호 숨기기" : "비밀번호 보기"}
            aria-pressed={revealed}
            className="shrink-0 px-[0.2em] py-[0.1em] font-mono text-[0.8em] tracking-[0.06em] text-[#a09888] transition-colors hover:text-[#111] disabled:opacity-50"
          >
            {revealed ? "숨기기" : "보기"}
          </button>
        )}
      </div>
    </div>
  );
};

export default AuthField;

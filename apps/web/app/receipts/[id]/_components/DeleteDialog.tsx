"use client";

import { useEffect, useRef } from "react";

const TEETH =
  "polygon(0 0,5% 100%,10% 0,15% 100%,20% 0,25% 100%,30% 0,35% 100%,40% 0,45% 100%,50% 0,55% 100%,60% 0,65% 100%,70% 0,75% 100%,80% 0,85% 100%,90% 0,95% 100%,100% 0)";

/**
 * 삭제 확인. 되돌릴 수 없는 동작이라 한 번 묻는다.
 *
 * 열릴 때 취소에 포커스를 둔다 — 엔터를 연타하다 지우는 것을 막는다.
 */
const DeleteDialog = ({
  title,
  pending,
  onCancel,
  onConfirm,
}: {
  title: string;
  pending: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) => {
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    cancelRef.current?.focus();
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !pending) onCancel();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onCancel, pending]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(30,28,25,0.45)] px-5"
      onClick={() => !pending && onCancel()}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="delete-title"
        className="relative w-full max-w-[272px] -rotate-[0.4deg] bg-[#f2ede4] px-5 pb-5 pt-6 font-mono shadow-[0_8px_28px_rgba(0,0,0,0.3)]"
        onClick={(e) => e.stopPropagation()}
      >
        <span
          className="absolute -top-[5px] left-0 right-0 h-[5px] bg-[#f2ede4]"
          aria-hidden
          style={{ clipPath: TEETH, transform: "scaleY(-1)" }}
        />

        <div className="flex justify-between border-b border-[#333] pb-[7px] text-[8px] uppercase tracking-[0.18em] text-[#555]">
          <span>MOOD RECEIPT</span>
          <span>DELETE</span>
        </div>

        <div className="px-0 pb-1 pt-4 text-center">
          <b id="delete-title" className="mb-3 block text-[13px] text-[#111]">
            영수증을 삭제할까요?
          </b>
          <p className="mb-3 border-y border-dashed border-[#bbb] py-[7px] text-[11px] font-bold text-[#111]">
            {title}
          </p>
          <p className="text-[9.5px] leading-[1.75] text-[#777]">
            지운 영수증은 목록에서 사라집니다.
          </p>
        </div>

        <div className="mt-[17px] flex gap-[7px]">
          <button
            ref={cancelRef}
            type="button"
            onClick={onCancel}
            disabled={pending}
            className="flex-1 border border-[#bbb] p-[10px] text-[10px] uppercase tracking-[0.14em] text-[#777] disabled:opacity-50"
          >
            취소
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={pending}
            className="flex-1 border border-[#b05a4a] bg-[#b05a4a] p-[10px] text-[10px] uppercase tracking-[0.14em] text-[#f2ede4] disabled:opacity-60"
          >
            {pending ? "삭제 중…" : "삭제"}
          </button>
        </div>

        <span
          className="absolute -bottom-[5px] left-0 right-0 h-[5px] bg-[#f2ede4]"
          aria-hidden
          style={{ clipPath: TEETH }}
        />
      </div>
    </div>
  );
};

export default DeleteDialog;

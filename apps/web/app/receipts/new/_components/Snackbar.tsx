"use client";

import { useEffect, useState } from "react";

export interface SnackMessage {
  text: string;
  isError: boolean;
  /** 같은 문구를 연속으로 띄울 때 타이머를 다시 돌리기 위한 값 */
  key: number;
}

const Snackbar = ({ message }: { message: SnackMessage | null }) => {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!message) return;
    setVisible(true);
    const timer = setTimeout(() => setVisible(false), 3000);
    return () => clearTimeout(timer);
  }, [message]);

  if (!message) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className={[
        "fixed bottom-7 left-1/2 z-[100] max-w-[calc(100vw-32px)] -translate-x-1/2 rounded-sm px-[18px] py-3 text-[12.5px] leading-normal text-[#f6f2ea] shadow-[0_4px_18px_rgba(0,0,0,0.3)] transition-all duration-200",
        message.isError ? "bg-[#7c1f1c]" : "bg-[#1d1b19]",
        visible ? "translate-y-0 opacity-100" : "translate-y-4 opacity-0",
      ].join(" ")}
    >
      {message.text}
    </div>
  );
};

export default Snackbar;

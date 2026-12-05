import { Suspense } from "react";
import Link from "next/link";
import { requireUser } from "@/app/_libs/auth";
import LogoutButton from "./_components/LogoutButton";
import ReceiptGrid from "./_components/ReceiptGrid";
import { fetchMyReceiptsOnServer } from "./_server";

/** 세션을 읽으므로 Suspense 경계 안에 있어야 한다 */
const NoteContent = async () => {
  const user = await requireUser();
  const result = await fetchMyReceiptsOnServer();

  return (
    <>
      <header className="mb-10 flex w-full items-center justify-between border-b border-neutral-300 pb-5">
        <div>
          <h1 className="font-mono text-sm tracking-[0.1em] text-neutral-800">
            {user.name}님의 노트
          </h1>
          {result.ok && (
            <p className="mt-1 text-xs text-neutral-500">
              영수증 {result.receipts.length}장
            </p>
          )}
        </div>
        <div className="flex items-center gap-3">
          <Link
            href="/receipts/new"
            className="border border-neutral-800 px-3 py-1.5 text-xs transition hover:bg-neutral-100"
          >
            영수증 작성
          </Link>
          <LogoutButton />
        </div>
      </header>

      {/* 못 불러온 것을 "비어 있다" 고 말하지 않는다 */}
      {result.ok ? (
        <ReceiptGrid receipts={result.receipts} />
      ) : (
        <p className="py-20 text-center text-sm text-neutral-500">
          영수증을 불러오지 못했습니다. 잠시 후 다시 시도해주세요.
        </p>
      )}
    </>
  );
};

const NotePage = () => {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-5xl flex-col px-6 pb-24 pt-10">
      <Suspense
        fallback={<p className="text-sm text-neutral-400">불러오는 중…</p>}
      >
        <NoteContent />
      </Suspense>
    </main>
  );
};

export default NotePage;

import { Suspense } from "react";
import Link from "next/link";
import Receipt from "../components/Receipt";
import { requireUser } from "@/app/_libs/auth";
import LogoutButton from "./_components/LogoutButton";

/** 세션을 읽으므로 Suspense 경계 안에 있어야 한다 */
const NoteContent = async () => {
  const user = await requireUser();

  return (
    <>
      <header className="flex w-full max-w-md items-center justify-between">
        <p className="text-sm text-neutral-600">{user.name}님의 노트</p>
        <div className="flex items-center gap-3">
          <Link
            href="/receipts/new"
            className="rounded border border-neutral-800 px-3 py-1.5 text-xs transition hover:bg-neutral-100"
          >
            영수증 작성
          </Link>
          <LogoutButton />
        </div>
      </header>

      <Receipt />
    </>
  );
};

const NotePage = () => {
  return (
    <main className="flex min-h-screen w-full flex-col items-center gap-6 p-6">
      <Suspense fallback={<p className="text-sm text-neutral-400">불러오는 중…</p>}>
        <NoteContent />
      </Suspense>
    </main>
  );
};

export default NotePage;

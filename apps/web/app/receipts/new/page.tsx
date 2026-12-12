import { Suspense } from "react";
import Link from "next/link";
import { CATEGORY_NAME_LIST } from "@mood-receipt/types";
import { requireUser } from "@/app/_libs/auth";
import { fetchCategoriesOnServer } from "./_server";
import ReceiptForm from "./_components/ReceiptForm";

/** 세션을 읽으므로 Suspense 경계 안에 있어야 한다 */
const NewContent = async () => {
  await requireUser();
  const categories = await fetchCategoriesOnServer();

  if (categories.length === 0) {
    return (
      <p className="text-sm text-neutral-500">
        카테고리를 불러오지 못했습니다. 잠시 후 다시 시도해주세요.
      </p>
    );
  }

  return <ReceiptForm categories={categories} />;
};

/** 넓은 화면에서 영수증 옆을 채운다. 좁은 화면에서는 숨긴다 */
const Guide = () => (
  <aside className="hidden max-w-sm lg:block">
    <h2 className="text-3xl font-bold leading-snug tracking-tight text-neutral-800">
      오늘 본 것을
      <br />
      영수증으로 남겨보세요
    </h2>
    <p className="mt-5 text-[15px] leading-relaxed text-neutral-600">
      {CATEGORY_NAME_LIST.join(", ")}.
      <br />
      무엇을 보았고 어떻게 느꼈는지 한 장에 담습니다.
    </p>

    <dl className="mt-10 space-y-4 border-t border-neutral-300 pt-8 text-sm">
      <div className="flex gap-4">
        <dt className="w-20 shrink-0 text-neutral-500">카테고리</dt>
        {/* 하드코딩하면 카테고리를 더할 때 조용히 빠진다 — 공유 상수에서 만든다 */}
        <dd className="text-neutral-700">
          {CATEGORY_NAME_LIST.join(" · ")}
        </dd>
      </div>
      <div className="flex gap-4">
        <dt className="w-20 shrink-0 text-neutral-500">별점</dt>
        <dd className="text-neutral-700">0.5 단위로 매깁니다</dd>
      </div>
      <div className="flex gap-4">
        <dt className="w-20 shrink-0 text-neutral-500">장소</dt>
        <dd className="text-neutral-700">비워두어도 됩니다</dd>
      </div>
    </dl>
  </aside>
);

const NewPage = () => {
  return (
    <div className="flex min-h-dvh w-full flex-col px-5 pb-24 pt-8 lg:px-10">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between">
        <h1 className="text-sm font-bold tracking-[0.1em]">영수증 작성</h1>
        <Link
          href="/notes"
          className="text-xs text-neutral-600 underline underline-offset-2 hover:text-neutral-900"
        >
          내 노트
        </Link>
      </header>

      <div className="mx-auto flex w-full max-w-5xl flex-1 items-center justify-center gap-20 py-10 lg:justify-between">
        <Guide />

        <Suspense
          fallback={<p className="text-sm text-neutral-400">불러오는 중…</p>}
        >
          <NewContent />
        </Suspense>
      </div>
    </div>
  );
};

export default NewPage;

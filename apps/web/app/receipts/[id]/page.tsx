import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/app/_libs/auth";
import { fetchCategoriesOnServer } from "../new/_server";
import ReceiptForm from "../new/_components/ReceiptForm";
import { fetchReceiptOnServer } from "./_server";

/**
 * 세션과 params 를 읽으므로 Suspense 경계 안에 있어야 한다.
 *
 * params 를 바깥에서 await 하면 Next 가 "이 라우트는 통째로 요청마다 다르다"
 * 고 보고 헤더까지 프리렌더를 포기한다. 안으로 넣어야 정적 shell 이 남는다.
 */
const DetailContent = async ({
  params,
}: {
  params: Promise<{ id: string }>;
}) => {
  await requireUser();

  const { id } = await params;
  const numericId = Number(id);
  // 숫자가 아닌 id 는 백엔드까지 보내지 않는다
  if (!Number.isInteger(numericId) || numericId < 1) {
    notFound();
  }

  const [result, categories] = await Promise.all([
    fetchReceiptOnServer(numericId),
    fetchCategoriesOnServer(),
  ]);

  // 없거나 남의 것. 백엔드가 둘을 구분해 주지 않는다
  if (!result.ok && result.reason === "notFound") {
    notFound();
  }

  // 못 불러온 것을 "없다" 고 말하지 않는다
  if (!result.ok || categories.length === 0) {
    return (
      <p className="py-20 text-center text-sm text-neutral-500">
        영수증을 불러오지 못했습니다. 잠시 후 다시 시도해주세요.
      </p>
    );
  }

  return (
    <ReceiptForm
      categories={categories}
      mode="edit"
      receipt={result.receipt}
    />
  );
};

const DetailPage = ({ params }: { params: Promise<{ id: string }> }) => {
  return (
    <div className="flex min-h-dvh w-full flex-col px-5 pb-24 pt-8 lg:px-10">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between">
        <h1 className="text-sm font-bold tracking-[0.1em]">영수증</h1>
        <Link
          href="/notes"
          className="text-xs text-neutral-600 underline underline-offset-2 hover:text-neutral-900"
        >
          내 노트
        </Link>
      </header>

      <div className="mx-auto flex w-full max-w-5xl flex-1 items-center justify-center py-10">
        <Suspense
          fallback={<p className="text-sm text-neutral-400">불러오는 중…</p>}
        >
          <DetailContent params={params} />
        </Suspense>
      </div>
    </div>
  );
};

export default DetailPage;

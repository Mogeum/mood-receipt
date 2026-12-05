import { Suspense } from "react";
import Link from "next/link";
import type { Receipt } from "@mood-receipt/types";
import { requireUser } from "@/app/_libs/auth";
import LogoutButton from "./_components/LogoutButton";
import ReceiptGrid from "./_components/ReceiptGrid";

/**
 * 임시 더미. 다음 단위에서 _server.ts 의 실제 조회로 바꾼다.
 * 모양을 눈으로 확인하기 위한 것이므로 여기서만 쓴다.
 */
const DUMMY: Receipt[] = [
  {
    id: 25,
    title: "파과",
    viewedAt: "2026-11-28",
    place: "교보문고 광화문점",
    rating: 4.5,
    review:
      "늙음을 다루는 방식이 좋았다. 몸이 말을 듣지 않는다는 것과 마음이 꺾인다는 것은 다른 일이라는 걸, 조각이 보여준다. 읽는 동안 계속 손이 아팠다. 마지막 장을 덮고도 한참 앉아 있었다.",
    imageUrl: null,
    isPublic: true,
    createdAt: "2026-11-28T10:00:00.000Z",
    category: { id: 4, slug: "book", name: "책", order: 3 },
  },
  {
    id: 24,
    title: "거장의 시선, 사람을 향하다",
    viewedAt: "2026-11-22",
    place: "국립중앙박물관",
    rating: 5,
    review: "영국 내셔널갤러리 소장품을 이렇게 가까이 볼 일이 또 있을까.",
    imageUrl: null,
    isPublic: true,
    createdAt: "2026-11-22T10:00:00.000Z",
    category: { id: 3, slug: "exhibition", name: "전시", order: 2 },
  },
  {
    id: 23,
    title: "듄: 파트 2",
    viewedAt: "2026-11-15",
    place: "CGV 용산아이파크몰",
    rating: 4.5,
    review: "모래와 소리로 꽉 찬 세 시간. 아이맥스로 본 게 아깝지 않았다.",
    imageUrl: null,
    isPublic: false,
    createdAt: "2026-11-15T10:00:00.000Z",
    category: { id: 2, slug: "movie", name: "영화", order: 1 },
  },
  {
    id: 22,
    title: "레미제라블",
    viewedAt: "2026-11-09",
    place: "블루스퀘어 신한카드홀",
    rating: 5,
    review: "One Day More 에서 소리가 객석을 밀어냈다.",
    imageUrl: null,
    isPublic: true,
    createdAt: "2026-11-09T10:00:00.000Z",
    category: { id: 5, slug: "performance", name: "공연", order: 4 },
  },
  {
    id: 21,
    title: "소년이 온다",
    viewedAt: "2026-11-02",
    place: null,
    rating: 5,
    review:
      "읽는 내내 숨을 참았다. 기억하는 일이 왜 싸움이 되는지, 이 책이 알려준다.",
    imageUrl: null,
    isPublic: true,
    createdAt: "2026-11-02T10:00:00.000Z",
    category: { id: 4, slug: "book", name: "책", order: 3 },
  },
  {
    id: 20,
    title: "오펜하이머",
    viewedAt: "2026-10-26",
    place: "메가박스 코엑스",
    rating: 4,
    review: "대화만으로 긴장을 만드는 영화. 흑백 장면이 특히 좋았다.",
    imageUrl: null,
    isPublic: true,
    createdAt: "2026-10-26T10:00:00.000Z",
    category: { id: 2, slug: "movie", name: "영화", order: 1 },
  },
];

/** 세션을 읽으므로 Suspense 경계 안에 있어야 한다 */
const NoteContent = async () => {
  const user = await requireUser();

  return (
    <>
      <header className="mb-10 flex w-full items-center justify-between border-b border-neutral-300 pb-5">
        <div>
          <h1 className="font-mono text-sm tracking-[0.1em] text-neutral-800">
            {user.name}님의 노트
          </h1>
          <p className="mt-1 text-xs text-neutral-500">
            영수증 {DUMMY.length}장
          </p>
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

      <ReceiptGrid receipts={DUMMY} />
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

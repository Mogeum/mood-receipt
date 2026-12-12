import Link from "next/link";
import type { Receipt as ReceiptModel } from "@mood-receipt/types";
import Receipt from "@/app/components/Receipt";
import { isEmpty } from "../_model";
import EmptyNote from "./EmptyNote";

/** 종이를 붙여둔 느낌. 칸마다 조금씩 다르게 기울인다 */
const TILT = ["-0.5deg", "0.4deg", "-0.3deg", "0.6deg", "-0.6deg", "0.3deg"];

/**
 * 노트에 붙은 영수증들.
 *
 * 3열 → 2열(900px) → 1열(620px). 카드 높이가 420px 로 고정이라
 * 열이 줄어도 줄이 어긋나지 않는다.
 */
const ReceiptGrid = ({ receipts }: { receipts: ReceiptModel[] }) => {
  if (isEmpty(receipts)) return <EmptyNote />;

  return (
    /*
      auto-rows-fr 로 한 줄의 칸 높이를 같게 맞춘다.
      카드 안에 저자(책)·품목(카페) 줄이 들어오면서 내용 길이가 달라졌다 —
      실측으로 영화 440px, 책 465px, 카페(품목 4개) 527px 까지 벌어졌다.
      카드 내용을 깎는 대신 그리드에서 맞춘다. 짧은 카드가 늘어난다.
    */
    <ul className="grid w-full auto-rows-fr grid-cols-1 gap-x-7 gap-y-10 min-[620px]:grid-cols-2 min-[900px]:grid-cols-3">
      {receipts.map((receipt, i) => (
        <li
          key={receipt.id}
          className="h-full"
          style={{ transform: `rotate(${TILT[i % TILT.length]})` }}
        >
          <Link
            href={`/receipts/${receipt.id}`}
            aria-label={`${receipt.title} 영수증 열기`}
            // 칸 높이를 카드까지 흘려보낸다. 한 층이라도 빠지면 늘어나지 않는다
            className="block h-full transition-transform hover:-translate-y-1"
          >
            <Receipt receipt={receipt} />
          </Link>
        </li>
      ))}
    </ul>
  );
};

export default ReceiptGrid;

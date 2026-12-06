import "server-only";
import { cookies } from "next/headers";
import type { Receipt } from "@mood-receipt/types";
import { parseReceipt } from "@/app/notes/_server";

/**
 * 상세 조회 결과.
 *
 * "없음" 과 "못 불러옴" 을 구분한다. 없으면 404 화면을 띄워야 하고,
 * 백엔드 장애면 다시 시도하라고 해야 한다 — 둘을 뭉개면
 * 서버가 죽었을 때 영수증이 지워진 것처럼 보인다.
 */
export type ReceiptResult =
  | { ok: true; receipt: Receipt }
  | { ok: false; reason: "notFound" | "error" };

/** 영수증 한 장. 서버에서 먼저 받아 첫 렌더에 바로 그린다 */
export async function fetchReceiptOnServer(
  id: number,
): Promise<ReceiptResult> {
  const apiUrl = process.env.API_URL;
  if (!apiUrl) return { ok: false, reason: "error" };

  const token = (await cookies()).get("token")?.value;
  if (!token) return { ok: false, reason: "error" };

  try {
    const res = await fetch(`${apiUrl}/receipts/${id}`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });

    // 남의 것도 404 다. 백엔드가 존재 여부를 흘리지 않는다
    if (res.status === 404) return { ok: false, reason: "notFound" };
    if (!res.ok) return { ok: false, reason: "error" };

    const receipt = parseReceipt(await res.json());
    if (!receipt) return { ok: false, reason: "error" };

    return { ok: true, receipt };
  } catch {
    // Render Free 슬립 등으로 백엔드에 닿지 못한 경우
    return { ok: false, reason: "error" };
  }
}

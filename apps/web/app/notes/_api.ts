import type { Receipt } from "@mood-receipt/types";
import { httpClient } from "@/app/_libs/http-client";

/**
 * 내가 붙인 영수증 전부. 같은 출처의 /api 프록시를 거친다.
 *
 * 첫 렌더는 _server.ts 가 서버에서 받아 그린다. 이 함수는 발행·삭제 뒤
 * 클라이언트에서 목록을 다시 받아야 할 때 쓴다.
 */
export const fetchMyReceipts = (): Promise<Receipt[]> =>
  httpClient.get<Receipt[]>("/receipts");

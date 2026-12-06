import type { Receipt } from "@mood-receipt/types";
import { httpClient } from "@/app/_libs/http-client";
import type { ReceiptUpdateBody } from "./_model";

export const fetchReceipt = (id: number): Promise<Receipt> =>
  httpClient.get<Receipt>(`/receipts/${id}`);

export const updateReceipt = (
  id: number,
  body: ReceiptUpdateBody,
): Promise<Receipt> => httpClient.patch<Receipt>(`/receipts/${id}`, body);

/** 삭제는 204 라 본문이 없다 */
export const deleteReceipt = (id: number): Promise<void> =>
  httpClient.delete<void>(`/receipts/${id}`);

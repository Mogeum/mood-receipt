import type {
  Category,
  CreateReceiptBody,
  Receipt,
} from "@mood-receipt/types";
import { httpClient } from "@/app/_libs/http-client";

export const fetchCategories = (): Promise<Category[]> =>
  httpClient.get<Category[]>("/categories");

export const createReceipt = (body: CreateReceiptBody): Promise<Receipt> =>
  httpClient.post<Receipt>("/receipts", body);

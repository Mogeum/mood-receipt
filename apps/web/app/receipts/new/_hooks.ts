"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import type { CreateReceiptBody } from "@mood-receipt/types";
import { createReceipt, fetchCategories } from "./_api";

export const receiptKeys = {
  all: ["receipts"] as const,
  categories: ["categories"] as const,
};

export const useCategories = () =>
  useQuery({
    queryKey: receiptKeys.categories,
    queryFn: fetchCategories,
    staleTime: Infinity, // 카테고리는 바뀌지 않는다
  });

export const useCreateReceipt = (onError: (message: string) => void) => {
  const router = useRouter();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (body: CreateReceiptBody) => createReceipt(body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: receiptKeys.all });
      router.push("/notes");
    },
    onError: (error) => onError(toMessage(error)),
  });
};

/** 서버가 보낸 메시지를 꺼낸다. NestJS 는 문자열 또는 배열로 준다 */
export function toMessage(error: unknown): string {
  if (typeof error !== "object" || error === null) {
    return "영수증을 저장하지 못했습니다";
  }

  const response = Reflect.get(error, "response");
  if (typeof response !== "object" || response === null) {
    return "네트워크에 연결할 수 없습니다";
  }

  const data = Reflect.get(response, "data");
  if (typeof data !== "object" || data === null) {
    return "영수증을 저장하지 못했습니다";
  }

  const message = Reflect.get(data, "message");
  if (typeof message === "string") return message;
  if (Array.isArray(message) && typeof message[0] === "string") {
    return message[0];
  }
  return "영수증을 저장하지 못했습니다";
}

"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { receiptKeys, toMessage } from "../new/_hooks";
import { deleteReceipt, updateReceipt } from "./_api";
import type { ReceiptUpdateBody } from "./_model";

/** 수정. 성공하면 목록 캐시를 비우고 상세로 돌아간다 */
export const useUpdateReceipt = (
  id: number,
  onError: (message: string) => void,
  onSuccess?: () => void,
) => {
  const queryClient = useQueryClient();
  const router = useRouter();

  return useMutation({
    mutationFn: (body: ReceiptUpdateBody) => updateReceipt(id, body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: receiptKeys.all });
      // 서버 컴포넌트가 다시 읽게 한다 — 안 하면 옛 값이 그대로 보인다
      router.refresh();
      onSuccess?.();
    },
    onError: (error) => onError(toMessage(error)),
  });
};

/** 삭제. 성공하면 목록으로 보낸다 — 지워진 상세에 남아 있을 수 없다 */
export const useDeleteReceipt = (
  id: number,
  onError: (message: string) => void,
) => {
  const queryClient = useQueryClient();
  const router = useRouter();

  return useMutation({
    mutationFn: () => deleteReceipt(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: receiptKeys.all });
      router.push("/notes");
    },
    onError: (error) => onError(toMessage(error)),
  });
};

"use client";

import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { toMessage } from "@/app/receipts/new/_hooks";
import { createSession, login, signup } from "./_api";
import type { LoginForm, SignupForm } from "./_model";

/**
 * 로그인·가입은 토큰을 받은 뒤 쿠키로 바꾸는 두 단계다.
 * 둘 중 하나라도 실패하면 로그인되지 않은 것이다.
 */
const useAuthMutation = <T>(
  request: (form: T) => Promise<{ token: string }>,
  onError: (message: string) => void,
) => {
  const router = useRouter();

  return useMutation({
    mutationFn: async (form: T) => {
      const { token } = await request(form);
      await createSession(token);
    },
    onSuccess: () => {
      router.push("/notes");
      // 서버 컴포넌트가 새 쿠키로 다시 읽게 한다
      router.refresh();
    },
    onError: (error) => onError(toMessage(error)),
  });
};

export const useLogin = (onError: (message: string) => void) =>
  useAuthMutation<LoginForm>(login, onError);

export const useSignup = (onError: (message: string) => void) =>
  useAuthMutation<SignupForm>(signup, onError);

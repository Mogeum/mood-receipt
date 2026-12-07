import { httpClient } from "@/app/_libs/http-client";
import type { LoginForm, SignupForm } from "./_model";

/** 백엔드는 토큰만 준다. 쿠키로 바꾸는 건 /auth/session 이 한다 */
interface TokenResponse {
  token: string;
}

export const login = (form: LoginForm): Promise<TokenResponse> =>
  httpClient.post<TokenResponse>("/auth/login", {
    email: form.email.trim(),
    password: form.password,
  });

export const signup = (form: SignupForm): Promise<TokenResponse> =>
  httpClient.post<TokenResponse>("/auth/signup", {
    email: form.email.trim(),
    password: form.password,
    name: form.name.trim(),
  });

/**
 * 받은 토큰을 httpOnly 쿠키로 심는다.
 *
 * 같은 출처의 Route Handler 라 /api 프록시를 거치지 않는다 —
 * httpClient 는 baseURL 이 /api 라 쓸 수 없다.
 */
export const createSession = async (token: string): Promise<void> => {
  const res = await fetch("/auth/session", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token }),
  });
  if (!res.ok) throw new Error("로그인 상태를 저장하지 못했습니다");
};

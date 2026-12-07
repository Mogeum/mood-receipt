import "server-only";

/**
 * 토큰 쿠키 설정.
 *
 * 구글 콜백(`/auth/callback`)과 이메일 로그인(`/auth/session`)이 같은 값을
 * 써야 한다 — 한쪽만 바뀌면 로그인 경로에 따라 수명이 달라진다.
 */
export const TOKEN_COOKIE = {
  name: "token",
  options: {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7, // JWT_EXPIRES_IN 과 맞춘다
  },
} as const;

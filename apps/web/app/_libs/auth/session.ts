import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { User } from "@mood-receipt/types";

/** 백엔드 응답을 믿지 않고 모양을 확인한다 */
function parseUser(body: unknown): User | null {
  if (typeof body !== "object" || body === null) return null;

  const get = (key: string): unknown =>
    key in body ? Reflect.get(body, key) : undefined;

  const id = get("id");
  const email = get("email");
  const name = get("name");
  const avatarUrl = get("avatarUrl");

  if (typeof id !== "number") return null;
  if (typeof email !== "string") return null;
  if (typeof name !== "string") return null;
  if (avatarUrl !== null && typeof avatarUrl !== "string") return null;

  return { id, email, name, avatarUrl };
}

/** 쿠키의 토큰으로 백엔드에 유저를 묻는다. 실패하면 null */
async function fetchUser(token: string): Promise<User | null> {
  const apiUrl = process.env.API_URL;
  if (!apiUrl) return null;

  try {
    const res = await fetch(`${apiUrl}/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    if (!res.ok) return null;
    return parseUser(await res.json());
  } catch {
    // Render Free 슬립 등으로 백엔드에 닿지 못한 경우
    return null;
  }
}

/**
 * 로그인한 유저. 없으면 /login 으로 보낸다.
 *
 * use cache: private — 세션은 요청마다 다르고 브라우저에만 남는다.
 * redirect() 는 값을 반환하지 않고 던지므로 캐시되지 않는다.
 */
export async function requireUser(): Promise<User> {
  "use cache: private";

  const token = (await cookies()).get("token")?.value;
  if (!token) {
    redirect("/login");
  }

  const user = await fetchUser(token);
  if (!user) {
    redirect("/login");
  }

  return user;
}

/** 로그인 여부만 알고 싶을 때. redirect 하지 않는다 */
export async function getCurrentUser(): Promise<User | null> {
  "use cache: private";

  const token = (await cookies()).get("token")?.value;
  if (!token) return null;

  return fetchUser(token);
}

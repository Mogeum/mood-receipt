"use client";

import axios, { type AxiosInstance } from "axios";

/**
 * baseURL 은 백엔드가 아니라 같은 출처의 Route Handler(/api)다.
 * 토큰은 httpOnly 쿠키라 JS 가 못 읽으므로 request 인터셉터로 주입하지 않고,
 * 브라우저가 쿠키를 자동 첨부 → Route Handler 가 Authorization 헤더로 변환한다.
 */
export const httpClient = (() => {
  const instance: AxiosInstance = axios.create({
    baseURL: "/api",
    withCredentials: true,
  });

  instance.interceptors.response.use(undefined, (error) => {
    // 401 이면 로그인으로. 쿠키 삭제는 서버만 할 수 있으므로 여기선 이동만.
    if (error.response?.status === 401) {
      // 인터셉터는 React 밖이라 useRouter 를 쓸 수 없다
      if (
        typeof window !== "undefined" &&
        window.location.pathname !== "/login"
      ) {
        window.location.replace("/login");
      }
    }
    return Promise.reject(error); // 안 하면 에러가 성공으로 삼켜진다
  });

  return {
    get: async <T>(url: string, params?: Record<string, unknown>): Promise<T> =>
      (await instance.get<T>(url, { params })).data,
    post: async <T>(url: string, data?: unknown): Promise<T> =>
      (await instance.post<T>(url, data)).data,
    patch: async <T>(url: string, data?: unknown): Promise<T> =>
      (await instance.patch<T>(url, data)).data,
    delete: async <T>(url: string): Promise<T> =>
      (await instance.delete<T>(url)).data,
  };
})();

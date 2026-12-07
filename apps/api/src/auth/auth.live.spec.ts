import { describe, expect, it } from 'vitest';

/**
 * 실제 API 를 때리는 통합 테스트. 4000 에 서버가 떠 있어야 돈다.
 * 꺼져 있으면 전부 건너뛴다 — 단위 테스트 실행을 막지 않는다.
 *
 * 자기가 만든 계정만 쓰고 끝나면 지운다.
 */
const BASE = 'http://127.0.0.1:4000';

const api = async (
  method: string,
  path: string,
  opts: { body?: unknown; token?: string } = {},
) => {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      ...(opts.token ? { Authorization: `Bearer ${opts.token}` } : {}),
      ...(opts.body ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(opts.body ? { body: JSON.stringify(opts.body) } : {}),
  });
  const text = await res.text();
  return {
    status: res.status,
    body: text ? (JSON.parse(text) as Record<string, unknown>) : null,
  };
};

/** describe.skipIf 는 파일 로드 시점에 평가된다 — beforeAll 로는 늦다 */
const up = await (async () => {
  try {
    const res = await fetch(`${BASE}/categories`);
    return res.ok;
  } catch {
    return false;
  }
})();

const signup = async (suffix: string) => {
  const email = `live-${Date.now()}-${suffix}@test.local`;
  const res = await api('POST', '/auth/signup', {
    body: { email, password: 'secret123', name: '통합 테스트' },
  });
  return { email, token: res.body!.token as string };
};

describe.skipIf(!up)('DELETE /auth/dev-user — 실제 서버', () => {
  it('자기 계정을 지우고 204 를 준다', async () => {
    const { token } = await signup('a');

    expect((await api('GET', '/auth/me', { token })).status).toBe(200);

    const res = await api('DELETE', '/auth/dev-user', { token });
    expect(res.status).toBe(204);
    expect(res.body).toBeNull();
  });

  it('지운 계정의 토큰으로는 아무것도 못 한다', async () => {
    const { token } = await signup('b');
    await api('DELETE', '/auth/dev-user', { token });

    expect((await api('GET', '/auth/me', { token })).status).toBe(404);
  });

  it('지운 계정으로는 로그인할 수 없다', async () => {
    const { email, token } = await signup('c');
    await api('DELETE', '/auth/dev-user', { token });

    const res = await api('POST', '/auth/login', {
      body: { email, password: 'secret123' },
    });
    expect(res.status).toBe(401);
  });

  it('지운 이메일로 다시 가입할 수 있다', async () => {
    const { email, token } = await signup('d');
    await api('DELETE', '/auth/dev-user', { token });

    const again = await api('POST', '/auth/signup', {
      body: { email, password: 'secret123', name: '재가입' },
    });
    expect(again.status).toBe(201);

    // 뒷정리
    await api('DELETE', '/auth/dev-user', {
      token: again.body!.token as string,
    });
  });

  describe('권한 없음', () => {
    it('토큰이 없으면 401', async () => {
      expect((await api('DELETE', '/auth/dev-user')).status).toBe(401);
    });

    // 실수로 운영 계정을 지우는 길을 막는다
    it('구글 계정은 지울 수 없다 (403)', async () => {
      const login = await api('POST', '/auth/dev-login');
      const token = login.body!.token as string;

      expect((await api('DELETE', '/auth/dev-user', { token })).status).toBe(
        403,
      );
      // 계정이 그대로 남아 있어야 한다
      expect((await api('GET', '/auth/me', { token })).status).toBe(200);
    });
  });
});

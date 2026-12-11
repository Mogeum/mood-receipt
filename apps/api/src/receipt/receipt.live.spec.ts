import { beforeAll, describe, expect, it } from 'vitest';

/**
 * 실제 API 를 때리는 통합 테스트. 4001 에 서버가 떠 있어야 돈다.
 * 꺼져 있으면 전부 건너뛴다 — 단위 테스트 실행을 막지 않는다.
 */
const BASE = 'http://127.0.0.1:4001';

let token = '';

/** 서버가 떠 있는지 먼저 확인한다. describe.skipIf 는 파일 로드 시점에
 *  평가되므로 beforeAll 로는 늦다 — 톱레벨 await 로 미리 묻는다 */
const up = await (async () => {
  try {
    const res = await fetch(`${BASE}/auth/dev-login`, { method: 'POST' });
    if (!res.ok) return false;
    token = ((await res.json()) as { token: string }).token;
    return true;
  } catch {
    return false;
  }
})();

const api = async (method: string, path: string, body?: unknown) => {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const text = await res.text();
  return {
    status: res.status,
    body: text ? (JSON.parse(text) as Record<string, unknown>) : null,
  };
};

describe.skipIf(!up)('DELETE /receipts/:id — 실제 서버', () => {
  let id = 0;

  beforeAll(async () => {
    const cats = await api('GET', '/categories');
    const first = (cats.body as unknown as { id: number }[])[0];
    const made = await api('POST', '/receipts', {
      categoryId: first.id,
      title: '삭제 테스트용',
      viewedAt: '2026-12-06',
      rating: 3,
      review: '지울 영수증',
    });
    id = made.body!.id as number;
  });

  it('삭제 전에는 상세가 보이고 deletedAt 은 응답에 없다', async () => {
    const r = await api('GET', `/receipts/${id}`);
    expect(r.status).toBe(200);
    expect(r.body).not.toHaveProperty('deletedAt');
  });

  it('삭제하면 204 에 본문이 없다', async () => {
    const r = await api('DELETE', `/receipts/${id}`);
    expect(r.status).toBe(204);
    expect(r.body).toBeNull();
  });

  it('삭제 후 상세는 404', async () => {
    const r = await api('GET', `/receipts/${id}`);
    expect(r.status).toBe(404);
  });

  /**
   * 개수가 아니라 id 로 본다.
   * 통합 테스트가 같은 서버·같은 계정을 쓰기 때문에 다른 파일이 영수증을
   * 만들거나 지우면 개수 단정이 어긋난다 — "그 영수증이 없다" 가 의도다.
   */
  it('삭제 후 목록에서 사라진다', async () => {
    const list = await api('GET', '/receipts');
    const ids = (list.body as unknown as { id: number }[]).map((r) => r.id);

    expect(ids).not.toContain(id);
  });

  it('삭제된 것은 수정할 수 없다', async () => {
    const r = await api('PATCH', `/receipts/${id}`, { title: '되살리기' });
    expect(r.status).toBe(404);
  });

  it('이미 지운 것을 또 지우면 404', async () => {
    const r = await api('DELETE', `/receipts/${id}`);
    expect(r.status).toBe(404);
  });

  it('권한 없음: 남의 영수증은 404', async () => {
    const r = await api('DELETE', '/receipts/9');
    expect(r.status).toBe(404);
  });

  it('권한 없음: 없는 id 는 404', async () => {
    const r = await api('DELETE', '/receipts/999999');
    expect(r.status).toBe(404);
  });

  it('숫자가 아닌 id 는 400', async () => {
    const r = await api('DELETE', '/receipts/abc');
    expect(r.status).toBe(400);
  });

  it('토큰이 없으면 401', async () => {
    const saved = token;
    token = '';
    const r = await api('DELETE', `/receipts/${id}`);
    token = saved;
    expect(r.status).toBe(401);
  });
});

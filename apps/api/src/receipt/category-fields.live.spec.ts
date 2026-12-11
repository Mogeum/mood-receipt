import { beforeAll, describe, expect, it } from 'vitest';

/**
 * 카테고리 전용 필드(저자·품목)를 실제 서버로 확인한다. 4001 에 떠 있어야 돈다.
 * 꺼져 있으면 전부 건너뛴다 — 단위 테스트 실행을 막지 않는다.
 *
 * 단위 테스트는 Prisma 를 목으로 바꿔 돌기 때문에
 * DB CHECK 제약·Cascade·트랜잭션이 실제로 동작하는지는 여기서만 드러난다.
 */
const BASE = 'http://127.0.0.1:4001';

let token = '';

/** describe.skipIf 는 파일 로드 시점에 평가된다 — beforeAll 로는 늦다 */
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

interface Item {
  id: number;
  name: string;
  quantity: number;
}

const itemsOf = (body: Record<string, unknown> | null): Item[] =>
  (body?.menuItems as Item[] | undefined) ?? [];

/** 테스트가 만든 것을 모아 끝에 지운다 */
const made: number[] = [];

const createReceipt = async (body: Record<string, unknown>) => {
  const res = await api('POST', '/receipts', body);
  if (typeof res.body?.id === 'number') made.push(res.body.id);
  return res;
};

describe.skipIf(!up)('카테고리 전용 필드 — 실제 서버', () => {
  let bookId = 0;
  let cafeId = 0;
  let movieId = 0;

  beforeAll(async () => {
    const cats = await api('GET', '/categories');
    const list = cats.body as unknown as { id: number; slug: string }[];
    const find = (slug: string) => {
      const found = list.find((c) => c.slug === slug);
      if (!found) throw new Error(`카테고리가 없습니다: ${slug}`);
      return found.id;
    };
    bookId = find('book');
    cafeId = find('cafe');
    movieId = find('movie');
  });

  const book = (over: Record<string, unknown> = {}) => ({
    categoryId: bookId,
    title: '통합 — 책',
    viewedAt: '2026-11-20',
    author: '한강',
    rating: 5,
    review: 'x',
    ...over,
  });

  const cafe = (over: Record<string, unknown> = {}) => ({
    categoryId: cafeId,
    title: '통합 — 카페',
    viewedAt: '2026-12-07',
    rating: 4.5,
    review: 'x',
    ...over,
  });

  describe('책 저자', () => {
    it('저자를 저장하고 앞뒤 공백을 떼낸다', async () => {
      const res = await createReceipt(book({ author: '  한강  ' }));

      expect(res.status).toBe(201);
      expect(res.body!.author).toBe('한강');
    });

    it('에러 응답: 책인데 저자가 없으면 400', async () => {
      const res = await createReceipt(book({ author: undefined }));

      expect(res.status).toBe(400);
      expect(JSON.stringify(res.body)).toContain('저자');
    });

    // 공백만 넣어 필수를 우회하지 못하게 한다
    it.each(['', '   '])(
      '에러 응답: 책인데 저자가 %j 면 400',
      async (author) => {
        const res = await createReceipt(book({ author }));
        expect(res.status).toBe(400);
      },
    );

    it('책이 아니면 저자를 안 보내도 되고 빈 문자열로 온다', async () => {
      const res = await createReceipt({
        categoryId: movieId,
        title: '통합 — 영화',
        viewedAt: '2026-12-01',
        rating: 4,
        review: 'x',
      });

      expect(res.status).toBe(201);
      expect(res.body!.author).toBe('');
    });

    it('책이 아닌 카테고리로 바꾸면 저자가 지워진다', async () => {
      const created = await createReceipt(book());
      const id = created.body!.id as number;

      const res = await api('PATCH', `/receipts/${id}`, {
        categoryId: movieId,
      });

      expect(res.status).toBe(200);
      expect(res.body!.author).toBe('');
    });

    it('에러 응답: 책으로 바꾸는데 저자가 없으면 400', async () => {
      const created = await createReceipt({
        categoryId: movieId,
        title: '통합 — 전환',
        viewedAt: '2026-12-01',
        rating: 4,
        review: 'x',
      });
      const id = created.body!.id as number;

      const res = await api('PATCH', `/receipts/${id}`, {
        categoryId: bookId,
      });

      expect(res.status).toBe(400);
    });
  });

  describe('카페 품목', () => {
    it('보낸 순서대로 저장되고 id 가 함께 온다', async () => {
      const res = await createReceipt(
        cafe({
          menuItems: [
            { name: '아메리카노', quantity: 2 },
            { name: '소금빵', quantity: 1 },
          ],
        }),
      );

      expect(res.status).toBe(201);
      const items = itemsOf(res.body);
      expect(items.map((i) => [i.name, i.quantity])).toEqual([
        ['아메리카노', 2],
        ['소금빵', 1],
      ]);
      expect(items.every((i) => typeof i.id === 'number')).toBe(true);
    });

    // DB CHECK (quantity >= 1) 와 같은 규칙을 DTO 가 먼저 막는다
    it.each([0, -1])('에러 응답: 수량 %s 는 400', async (quantity) => {
      const res = await createReceipt(
        cafe({ menuItems: [{ name: '라떼', quantity }] }),
      );
      expect(res.status).toBe(400);
    });

    /**
     * 공백만인 줄은 거부하지 않고 버린다.
     * 품목 입력은 줄을 추가·삭제하는 방식이라 빈 줄이 남는 것이 정상적인
     * 사용 흐름이다 — 400 을 띄우면 무엇을 지우라는 것인지 알기 어렵다.
     * place·endedAt 과 같은 태도다. DB CHECK 는 앞단이 뚫렸을 때를 위해 남긴다.
     */
    it('빈 데이터: 공백만인 품목은 버리고 나머지를 저장한다', async () => {
      const res = await createReceipt(
        cafe({
          menuItems: [
            { name: '   ', quantity: 1 },
            { name: '소금빵', quantity: 1 },
          ],
        }),
      );

      expect(res.status).toBe(201);
      expect(itemsOf(res.body).map((i) => i.name)).toEqual(['소금빵']);
    });

    it('빈 데이터: 전부 공백이면 품목 없이 저장된다', async () => {
      const res = await createReceipt(
        cafe({ menuItems: [{ name: '  ', quantity: 1 }] }),
      );

      expect(res.status).toBe(201);
      expect(itemsOf(res.body)).toEqual([]);
    });

    it('수정하면 보낸 배열로 통째로 바뀐다', async () => {
      const created = await createReceipt(
        cafe({
          menuItems: [
            { name: '아메리카노', quantity: 1 },
            { name: '소금빵', quantity: 1 },
          ],
        }),
      );
      const id = created.body!.id as number;

      const res = await api('PATCH', `/receipts/${id}`, {
        menuItems: [{ name: '라떼', quantity: 3 }],
      });

      expect(res.status).toBe(200);
      expect(itemsOf(res.body).map((i) => [i.name, i.quantity])).toEqual([
        ['라떼', 3],
      ]);
    });

    it('빈 데이터: 빈 배열을 보내면 품목이 전부 지워진다', async () => {
      const created = await createReceipt(
        cafe({ menuItems: [{ name: '아메리카노', quantity: 1 }] }),
      );
      const id = created.body!.id as number;

      const res = await api('PATCH', `/receipts/${id}`, { menuItems: [] });

      expect(res.status).toBe(200);
      expect(itemsOf(res.body)).toEqual([]);
    });

    it('빈 데이터: 품목 없는 카페는 빈 배열로 온다', async () => {
      const res = await createReceipt(cafe());

      expect(res.status).toBe(201);
      expect(itemsOf(res.body)).toEqual([]);
    });

    it('품목을 쓰지 않는 카테고리로 보낸 품목은 붙지 않는다', async () => {
      const res = await createReceipt(
        book({ menuItems: [{ name: '아메리카노', quantity: 1 }] }),
      );

      expect(res.status).toBe(201);
      expect(itemsOf(res.body)).toEqual([]);
    });

    it('목록 조회에도 품목이 순서대로 실려 온다', async () => {
      const created = await createReceipt(
        cafe({
          title: '통합 — 목록 품목',
          menuItems: [
            { name: '첫째', quantity: 1 },
            { name: '둘째', quantity: 2 },
          ],
        }),
      );
      const id = created.body!.id as number;

      const list = await api('GET', '/receipts');
      const rows = list.body as unknown as Record<string, unknown>[];
      const found = rows.find((r) => r.id === id);

      expect(found).toBeDefined();
      expect(itemsOf(found!).map((i) => i.name)).toEqual(['첫째', '둘째']);
    });

    // 영수증을 지우면 품목도 함께 지워진다 (onDelete: Cascade).
    // 소프트 삭제라 행은 남지만 조회에서 사라지는지 본다
    it('삭제한 영수증의 품목은 더 이상 조회되지 않는다', async () => {
      const created = await createReceipt(
        cafe({ menuItems: [{ name: '사라질 품목', quantity: 1 }] }),
      );
      const id = created.body!.id as number;

      expect((await api('DELETE', `/receipts/${id}`)).status).toBe(204);
      expect((await api('GET', `/receipts/${id}`)).status).toBe(404);
    });
  });

  // 테스트가 만든 것을 전부 치운다. 실패를 삼키지 않는다 —
  // 삼키면 테스트는 초록불인데 영수증만 쌓인다
  it('뒷정리: 만든 영수증을 전부 지운다', async () => {
    const failed: string[] = [];
    for (const id of made) {
      const res = await api('DELETE', `/receipts/${id}`);
      if (res.status !== 204 && res.status !== 404) {
        failed.push(`${id}(${res.status})`);
      }
    }
    expect(failed).toEqual([]);
  });
});

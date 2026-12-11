import { Test } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PrismaService } from '../prisma/prisma.service.js';
import { ReceiptService } from './receipt.service.js';
import type { CreateReceiptDto } from './dto/create-receipt.dto.js';

/** 정상 입력. 각 테스트에서 필요한 필드만 덮어쓴다 */
const validDto = (over: Partial<CreateReceiptDto> = {}): CreateReceiptDto => ({
  title: '듄 파트2',
  viewedAt: '2026-11-30',
  place: 'CGV 용산',
  rating: 4.5,
  review: '모래가 좋았다',
  categoryId: 2,
  ...over,
});

/** Prisma 가 돌려주는 행 모양 (category 포함) */
const row = (over: Record<string, unknown> = {}) => ({
  id: 1,
  title: '듄 파트2',
  viewedAt: new Date('2026-11-30T00:00:00.000Z'),
  endedAt: null,
  place: 'CGV 용산',
  author: '',
  menuItems: [],
  rating: 4.5,
  review: '모래가 좋았다',
  imageUrl: null,
  isPublic: false,
  createdAt: new Date('2026-12-01T03:00:00.000Z'),
  updatedAt: new Date('2026-12-01T03:00:00.000Z'),
  userId: 10,
  categoryId: 2,
  category: { id: 2, slug: 'movie', name: '영화', order: 1 },
  ...over,
});

describe('ReceiptService', () => {
  let service: ReceiptService;
  const create = vi.fn();
  const findMany = vi.fn();
  const findFirst = vi.fn();
  const updateMany = vi.fn();
  // slugOf 가 카테고리를 읽는다 — 저자·품목이 필요한지는 slug 로 정해진다
  const categoryFindUnique = vi.fn();
  const menuDeleteMany = vi.fn();
  const menuCreateMany = vi.fn();

  beforeEach(async () => {
    vi.clearAllMocks();
    categoryFindUnique.mockResolvedValue({ slug: 'movie' });
    const mod = await Test.createTestingModule({
      providers: [
        ReceiptService,
        {
          provide: PrismaService,
          useValue: {
            receipt: { create, findMany, findFirst, updateMany },
            category: { findUnique: categoryFindUnique },
            menuItem: { deleteMany: menuDeleteMany, createMany: menuCreateMany },
            $transaction: (ops: unknown[]) => Promise.all(ops),
          },
        },
      ],
    }).compile();
    service = mod.get(ReceiptService);
  });

  describe('create', () => {
    it('작성자를 토큰의 userId 로 강제한다 (본문 값을 믿지 않는다)', async () => {
      create.mockResolvedValue(row());
      await service.create(10, validDto());

      expect(create.mock.calls[0]![0].data.userId).toBe(10);
    });

    it('날짜를 Date 로, 응답은 YYYY-MM-DD 로 돌려준다', async () => {
      create.mockResolvedValue(row());
      const result = await service.create(10, validDto());

      expect(create.mock.calls[0]![0].data.viewedAt).toBeInstanceOf(Date);
      expect(result.viewedAt).toBe('2026-11-30');
    });

    it('제목·감상의 공백을 제거한다', async () => {
      create.mockResolvedValue(row());
      await service.create(10, validDto({ title: '  듄  ', review: ' 좋음 ' }));

      const data = create.mock.calls[0]![0].data;
      expect(data.title).toBe('듄');
      expect(data.review).toBe('좋음');
    });

    it('빈 데이터: 공백만 있는 장소는 null 로 저장한다', async () => {
      create.mockResolvedValue(row({ place: null }));
      await service.create(10, validDto({ place: '   ' }));

      expect(create.mock.calls[0]![0].data.place).toBeNull();
    });

    it('장소를 안 보내면 null 로 저장한다', async () => {
      create.mockResolvedValue(row({ place: null }));
      await service.create(10, validDto({ place: undefined }));

      expect(create.mock.calls[0]![0].data.place).toBeNull();
    });

    it('isPublic 기본값은 false (실수로 공개되지 않게)', async () => {
      create.mockResolvedValue(row());
      await service.create(10, validDto({ isPublic: undefined }));

      expect(create.mock.calls[0]![0].data.isPublic).toBe(false);
    });

    it.each([4.23, 5.5, -1, 0.1])(
      '에러 응답: 별점 %s 는 400 이고 DB 를 건드리지 않는다',
      async (rating) => {
        await expect(service.create(10, validDto({ rating }))).rejects.toThrow(
          BadRequestException,
        );
        expect(create).not.toHaveBeenCalled();
      },
    );

    it.each([0, 0.5, 5])('별점 %s 는 통과한다', async (rating) => {
      create.mockResolvedValue(row({ rating }));
      await expect(
        service.create(10, validDto({ rating })),
      ).resolves.toBeDefined();
    });

    it('에러 응답: 없는 카테고리(FK 위반)는 500 이 아니라 400', async () => {
      create.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError('FK', {
          code: 'P2003',
          clientVersion: '5.22.0',
        }),
      );

      await expect(service.create(10, validDto({ categoryId: 999 }))).rejects.toThrow(
        BadRequestException,
      );
    });

    it('알 수 없는 DB 에러는 숨기지 않고 그대로 올린다', async () => {
      create.mockRejectedValue(new Error('연결 끊김'));

      await expect(service.create(10, validDto())).rejects.toThrow('연결 끊김');
    });

    it('모르는 slug 가 DB 에 있으면 조용히 넘기지 않는다', async () => {
      create.mockResolvedValue(
        row({ category: { id: 9, slug: 'podcast', name: '팟캐스트', order: 9 } }),
      );

      await expect(service.create(10, validDto())).rejects.toThrow(/podcast/);
    });
  });

  describe('카테고리 전용 필드 — 기간·메뉴', () => {
    it('기간을 Date 로 저장하고 YYYY-MM-DD 로 돌려준다', async () => {
      create.mockResolvedValue(
        row({ endedAt: new Date('2026-12-01T00:00:00.000Z') }),
      );
      const result = await service.create(
        10,
        validDto({ viewedAt: '2026-11-20', endedAt: '2026-12-01' }),
      );

      expect(create.mock.calls[0]![0].data.endedAt).toBeInstanceOf(Date);
      expect(result.endedAt).toBe('2026-12-01');
    });

    it('빈 데이터: 기간을 안 보내면 null 로 저장한다', async () => {
      create.mockResolvedValue(row());
      await service.create(10, validDto({ endedAt: undefined }));

      expect(create.mock.calls[0]![0].data.endedAt).toBeNull();
      expect((await service.create(10, validDto())).endedAt).toBeNull();
    });

    it('카페 품목을 순서대로 저장하고 이름의 공백을 떼낸다', async () => {
      categoryFindUnique.mockResolvedValue({ slug: 'cafe' });
      create.mockResolvedValue(row());

      await service.create(
        10,
        validDto({
          menuItems: [
            { name: '  아메리카노  ', quantity: 2 },
            { name: '소금빵', quantity: 1 },
          ],
        }),
      );

      expect(create.mock.calls[0]![0].data.menuItems.create).toEqual([
        { name: '아메리카노', quantity: 2, order: 0 },
        { name: '소금빵', quantity: 1, order: 1 },
      ]);
    });

    it('빈 데이터: 공백만인 품목은 버린다', async () => {
      categoryFindUnique.mockResolvedValue({ slug: 'cafe' });
      create.mockResolvedValue(row());

      await service.create(
        10,
        validDto({
          menuItems: [
            { name: '   ', quantity: 1 },
            { name: '소금빵', quantity: 1 },
          ],
        }),
      );

      expect(create.mock.calls[0]![0].data.menuItems.create).toEqual([
        { name: '소금빵', quantity: 1, order: 0 },
      ]);
    });

    // 카페가 아닌 카테고리에 품목을 보내도 붙지 않아야 한다
    it('품목을 쓰지 않는 카테고리로 보낸 품목은 버린다', async () => {
      create.mockResolvedValue(row());

      await service.create(
        10,
        validDto({ menuItems: [{ name: '아메리카노', quantity: 1 }] }),
      );

      expect(create.mock.calls[0]![0].data.menuItems).toBeUndefined();
    });

    // DB CHECK 제약과 같은 규칙을 앞에서도 막는다
    it('에러 응답: 종료일이 시작일보다 앞서면 400', async () => {
      await expect(
        service.create(
          10,
          validDto({ viewedAt: '2026-12-10', endedAt: '2026-12-01' }),
        ),
      ).rejects.toThrow(BadRequestException);

      // 저장 시도조차 하지 않는다
      expect(create).not.toHaveBeenCalled();
    });

    it('같은 날이면 통과한다 (하루에 다 읽은 책)', async () => {
      create.mockResolvedValue(
        row({ endedAt: new Date('2026-11-30T00:00:00.000Z') }),
      );
      await expect(
        service.create(
          10,
          validDto({ viewedAt: '2026-11-30', endedAt: '2026-11-30' }),
        ),
      ).resolves.toBeDefined();
    });
  });

  describe('책 저자 — 책에서만 필수', () => {
    const asBook = () => categoryFindUnique.mockResolvedValue({ slug: 'book' });

    it('책이면 저자를 저장한다', async () => {
      asBook();
      create.mockResolvedValue(row({ author: '한강' }));

      await service.create(10, validDto({ author: '  한강  ' }));

      expect(create.mock.calls[0]![0].data.author).toBe('한강');
    });

    it('에러 응답: 책인데 저자가 없으면 400', async () => {
      asBook();

      await expect(
        service.create(10, validDto({ author: undefined })),
      ).rejects.toThrow(BadRequestException);

      expect(create).not.toHaveBeenCalled();
    });

    // 공백만 넣어 필수를 우회하지 못하게 한다
    it.each(['', '   '])('에러 응답: 책인데 저자가 %j 면 400', async (author) => {
      asBook();

      await expect(service.create(10, validDto({ author }))).rejects.toThrow(
        BadRequestException,
      );
    });

    it('책이 아니면 저자를 안 보내도 되고 빈 문자열로 저장한다', async () => {
      create.mockResolvedValue(row());

      await service.create(10, validDto({ author: undefined }));

      expect(create.mock.calls[0]![0].data.author).toBe('');
    });

    // 영화에 저자가 붙으면 안 된다
    it('책이 아니면 보낸 저자를 버린다', async () => {
      create.mockResolvedValue(row());

      await service.create(10, validDto({ author: '한강' }));

      expect(create.mock.calls[0]![0].data.author).toBe('');
    });

    describe('수정', () => {
      // updateMine 은 updateMany 의 결과를 읽는다 — 목이 값을 돌려줘야 한다
      beforeEach(() => {
        updateMany.mockResolvedValue({ count: 1 });
      });

      it('에러 응답: 책으로 바꾸는데 저자가 비어 있으면 400', async () => {
        asBook();
        // 저장된 영수증은 영화라 author 가 빈 문자열이다
        findFirst.mockResolvedValue(row({ author: '' }));

        await expect(
          service.updateMine(10, 7, { categoryId: 4 }),
        ).rejects.toThrow(BadRequestException);

        expect(updateMany).not.toHaveBeenCalled();
      });

      it('책으로 바꾸면서 저자를 함께 보내면 통과한다', async () => {
        asBook();
        findFirst.mockResolvedValue(row({ author: '' }));

        await service.updateMine(10, 7, { categoryId: 4, author: '한강' });

        expect(updateMany.mock.calls[0]![0].data.author).toBe('한강');
      });

      it('이미 책이면 저장된 저자로 통과한다 (저자를 안 보내도 된다)', async () => {
        asBook();
        findFirst.mockResolvedValue(
          row({
            author: '한강',
            category: { id: 4, slug: 'book', name: '책', order: 3 },
          }),
        );

        await service.updateMine(10, 7, { title: '새 제목' });

        expect(updateMany).toHaveBeenCalled();
      });

      it('에러 응답: 책의 저자를 공백으로 비우면 400', async () => {
        asBook();
        findFirst.mockResolvedValue(
          row({
            author: '한강',
            category: { id: 4, slug: 'book', name: '책', order: 3 },
          }),
        );

        await expect(
          service.updateMine(10, 7, { author: '   ' }),
        ).rejects.toThrow(BadRequestException);
      });

      /**
       * 책에서 영화로 바꾸면 저자가 남는다 — 칸은 사라지는데 값이 남는다.
       * endedAt 에서 겪은 것과 같은 함정이다.
       */
      it('책이 아닌 카테고리로 바꾸면 저자를 지운다', async () => {
        categoryFindUnique.mockResolvedValue({ slug: 'movie' });
        findFirst.mockResolvedValue(
          row({
            author: '한강',
            category: { id: 4, slug: 'book', name: '책', order: 3 },
          }),
        );

        await service.updateMine(10, 7, { categoryId: 2 });

        expect(updateMany.mock.calls[0]![0].data.author).toBe('');
      });
    });
  });

  describe('findMine', () => {
    it('권한 없음: 내 userId 로만 조회한다', async () => {
      findMany.mockResolvedValue([]);
      await service.findMine(10);

      expect(findMany.mock.calls[0]![0].where).toEqual({
        userId: 10,
        deletedAt: null,
      });
    });

    it('빈 데이터: 기록이 없으면 빈 배열', async () => {
      findMany.mockResolvedValue([]);
      await expect(service.findMine(10)).resolves.toEqual([]);
    });

    it('감상일 최신순으로 정렬한다', async () => {
      findMany.mockResolvedValue([]);
      await service.findMine(10);

      expect(findMany.mock.calls[0]![0].orderBy).toEqual([
        { viewedAt: 'desc' },
        { id: 'desc' },
      ]);
    });
  });

  describe('findOneMine', () => {
    it('내 영수증 한 장을 공유 타입으로 돌려준다', async () => {
      findFirst.mockResolvedValue(row({ id: 7, userId: 10 }));

      const found = await service.findOneMine(10, 7);

      expect(found.id).toBe(7);
      expect(found.title).toBe('듄 파트2');
      expect(found.category.slug).toBe('movie');
      // Date 가 아니라 문자열로 나가야 한다
      expect(found.viewedAt).toBe('2026-11-30');
    });

    it('권한 없음: 조회 조건에 userId 를 함께 넣는다', async () => {
      findFirst.mockResolvedValue(row());
      await service.findOneMine(10, 7);

      // where 에 userId 가 없으면 남의 영수증도 찾힌다
      expect(findFirst.mock.calls[0]![0].where).toEqual({
        id: 7,
        userId: 10,
        deletedAt: null,
      });
    });

    it('권한 없음: 남의 영수증이면 404 다 (403 이 아니다)', async () => {
      // userId 가 안 맞으면 Prisma 가 null 을 준다
      findFirst.mockResolvedValue(null);

      await expect(service.findOneMine(10, 7)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('빈 데이터: 없는 id 면 404', async () => {
      findFirst.mockResolvedValue(null);

      await expect(service.findOneMine(10, 9999)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('404 메시지가 존재 여부를 흘리지 않는다', async () => {
      findFirst.mockResolvedValue(null);

      // "남의 것입니다" 같은 문구를 주면 403 과 다를 바 없다
      await expect(service.findOneMine(10, 7)).rejects.toThrow(
        '영수증을 찾을 수 없습니다',
      );
    });

    it('category 를 함께 가져온다', async () => {
      findFirst.mockResolvedValue(row());
      await service.findOneMine(10, 7);

      expect(findFirst.mock.calls[0]![0].include).toEqual({
        category: true,
        menuItems: { orderBy: { order: 'asc' } },
      });
    });
  });

  describe('updateMine', () => {
    beforeEach(() => {
      updateMany.mockResolvedValue({ count: 1 });
      findFirst.mockResolvedValue(row());
    });

    it('보낸 필드만 바꾼다', async () => {
      await service.updateMine(10, 7, { title: '새 제목' });

      expect(updateMany.mock.calls[0]![0].data).toEqual({ title: '새 제목' });
    });

    it('보내지 않은 필드는 data 에 넣지 않는다', async () => {
      await service.updateMine(10, 7, { rating: 3 });

      const data = updateMany.mock.calls[0]![0].data;
      expect(data).toEqual({ rating: 3 });
      expect('title' in data).toBe(false);
      expect('place' in data).toBe(false);
    });

    it('제목·감상의 앞뒤 공백을 떼고 저장한다', async () => {
      await service.updateMine(10, 7, { title: '  듄  ', review: '  좋다  ' });

      expect(updateMany.mock.calls[0]![0].data).toEqual({
        title: '듄',
        review: '좋다',
      });
    });

    it('장소에 빈 문자열을 보내면 지운다 (선택 항목)', async () => {
      await service.updateMine(10, 7, { place: '' });

      expect(updateMany.mock.calls[0]![0].data).toEqual({ place: null });
    });

    it('장소가 공백뿐이어도 지운다', async () => {
      await service.updateMine(10, 7, { place: '   ' });

      expect(updateMany.mock.calls[0]![0].data).toEqual({ place: null });
    });

    // updateMany 는 중첩 쓰기를 못 받는다. connect 를 쓰면 런타임에 터진다
    it('카테고리는 connect 가 아니라 categoryId 로 바꾼다', async () => {
      await service.updateMine(10, 7, { categoryId: 4 });

      const data = updateMany.mock.calls[0]![0].data;
      expect(data.categoryId).toBe(4);
      expect('category' in data).toBe(false);
    });

    it('권한 없음: where 에 userId 를 함께 건다', async () => {
      await service.updateMine(10, 7, { title: 'x' });

      expect(updateMany.mock.calls[0]![0].where).toEqual({
        id: 7,
        userId: 10,
        deletedAt: null,
      });
    });

    it('권한 없음: 남의 것이면 404 (바뀐 행이 0)', async () => {
      updateMany.mockResolvedValue({ count: 0 });

      await expect(
        service.updateMine(10, 7, { title: 'x' }),
      ).rejects.toThrow(NotFoundException);
    });

    // 바꿀 게 없어도 updateMany 는 count: 0 을 준다 — 404 로 읽으면 안 된다
    it('빈 데이터: 빈 본문이면 쓰지 않고 현재 값을 준다', async () => {
      const found = await service.updateMine(10, 7, {});

      expect(updateMany).not.toHaveBeenCalled();
      expect(found.id).toBe(1);
    });

    it('빈 데이터: 빈 본문이라도 남의 것이면 404', async () => {
      findFirst.mockResolvedValue(null);

      await expect(service.updateMine(10, 7, {})).rejects.toThrow(
        NotFoundException,
      );
    });

    it('에러 응답: 별점이 0.5 단위가 아니면 400', async () => {
      await expect(
        service.updateMine(10, 7, { rating: 0.3 }),
      ).rejects.toThrow(BadRequestException);

      expect(updateMany).not.toHaveBeenCalled();
    });

    it('에러 응답: 없는 카테고리면 400 (500 아님)', async () => {
      updateMany.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError('FK', {
          code: 'P2003',
          clientVersion: '5',
        }),
      );

      await expect(
        service.updateMine(10, 7, { categoryId: 9999 }),
      ).rejects.toThrow('존재하지 않는 카테고리입니다');
    });

    it('알 수 없는 DB 에러는 그대로 전파한다', async () => {
      updateMany.mockRejectedValue(new Error('연결 끊김'));

      await expect(
        service.updateMine(10, 7, { title: 'x' }),
      ).rejects.toThrow('연결 끊김');
    });

    it('수정 뒤 최신 값을 다시 읽어 돌려준다', async () => {
      findFirst.mockResolvedValue(row({ title: '바뀐 제목' }));

      const found = await service.updateMine(10, 7, { title: '바뀐 제목' });

      expect(found.title).toBe('바뀐 제목');
      expect(findFirst).toHaveBeenCalled();
    });
  });

  describe('수정 — 기간·메뉴', () => {
    beforeEach(() => {
      updateMany.mockResolvedValue({ count: 1 });
      findFirst.mockResolvedValue(row());
    });

    it('기간을 Date 로 바꿔 저장한다', async () => {
      await service.updateMine(10, 7, { endedAt: '2026-12-05' });

      expect(updateMany.mock.calls[0]![0].data.endedAt).toBeInstanceOf(Date);
    });

    it('기간에 빈 문자열을 보내면 지운다 (책을 다른 카테고리로 바꿀 때)', async () => {
      await service.updateMine(10, 7, { endedAt: '' });

      expect(updateMany.mock.calls[0]![0].data).toEqual({ endedAt: null });
    });

    it('품목은 보낸 배열로 통째로 바꾼다', async () => {
      categoryFindUnique.mockResolvedValue({ slug: 'cafe' });
      findFirst.mockResolvedValue(
        row({ category: { id: 6, slug: 'cafe', name: '카페', order: 5 } }),
      );

      await service.updateMine(10, 7, {
        menuItems: [{ name: '라떼', quantity: 1 }],
      });

      // 지우고 다시 넣는다 — 어느 줄이 바뀌었는지 맞추지 않는다
      expect(menuDeleteMany).toHaveBeenCalledWith({ where: { receiptId: 7 } });
      expect(menuCreateMany.mock.calls[0]![0].data).toEqual([
        { name: '라떼', quantity: 1, order: 0, receiptId: 7 },
      ]);
    });

    it('빈 데이터: 품목에 빈 배열을 보내면 전부 지운다', async () => {
      categoryFindUnique.mockResolvedValue({ slug: 'cafe' });
      findFirst.mockResolvedValue(
        row({ category: { id: 6, slug: 'cafe', name: '카페', order: 5 } }),
      );

      await service.updateMine(10, 7, { menuItems: [] });

      expect(menuDeleteMany).toHaveBeenCalledWith({ where: { receiptId: 7 } });
      expect(menuCreateMany).not.toHaveBeenCalled();
    });

    /**
     * 한쪽만 보내는 경우가 함정이다.
     * 저장된 값과 비교하지 않으면 거꾸로인 기간이 통과한다.
     */
    it('에러 응답: 종료일만 보냈는데 저장된 시작일보다 앞서면 400', async () => {
      // 저장된 viewedAt 은 2026-11-30 이다
      await expect(
        service.updateMine(10, 7, { endedAt: '2026-11-01' }),
      ).rejects.toThrow(BadRequestException);

      expect(updateMany).not.toHaveBeenCalled();
    });

    it('에러 응답: 시작일만 보냈는데 저장된 종료일보다 뒤면 400', async () => {
      findFirst.mockResolvedValue(
        row({ endedAt: new Date('2026-12-01T00:00:00.000Z') }),
      );

      await expect(
        service.updateMine(10, 7, { viewedAt: '2026-12-10' }),
      ).rejects.toThrow(BadRequestException);

      expect(updateMany).not.toHaveBeenCalled();
    });

    it('두 필드를 함께 보내면 보낸 값끼리 비교한다', async () => {
      findFirst.mockResolvedValue(
        row({ endedAt: new Date('2026-12-01T00:00:00.000Z') }),
      );

      // 저장된 값과 무관하게 보낸 쌍이 올바르면 통과한다
      await expect(
        service.updateMine(10, 7, {
          viewedAt: '2027-01-01',
          endedAt: '2027-01-10',
        }),
      ).resolves.toBeDefined();
    });

    it('기간과 무관한 필드만 보내면 조회하지 않는다', async () => {
      await service.updateMine(10, 7, { title: '새 제목' });

      // findOneMine 은 수정 후 응답용으로 한 번만 불린다
      expect(findFirst).toHaveBeenCalledTimes(1);
    });
  });

  describe('removeMine', () => {
    it('행을 지우지 않고 deletedAt 을 찍는다 (소프트 삭제)', async () => {
      updateMany.mockResolvedValue({ count: 1 });

      await service.removeMine(10, 7);

      const call = updateMany.mock.calls[0]![0];
      expect(call.data.deletedAt).toBeInstanceOf(Date);
    });

    it('권한 없음: where 에 userId 를 함께 건다', async () => {
      updateMany.mockResolvedValue({ count: 1 });

      await service.removeMine(10, 7);

      expect(updateMany.mock.calls[0]![0].where).toEqual({
        id: 7,
        userId: 10,
        deletedAt: null,
      });
    });

    it('권한 없음: 남의 영수증이면 404', async () => {
      updateMany.mockResolvedValue({ count: 0 });

      await expect(service.removeMine(10, 7)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('빈 데이터: 없는 id 면 404', async () => {
      updateMany.mockResolvedValue({ count: 0 });

      await expect(service.removeMine(10, 9999)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('이미 지운 것을 또 지우면 404', async () => {
      // alive 조건에 걸려 count 가 0 이 된다
      updateMany.mockResolvedValue({ count: 0 });

      await expect(service.removeMine(10, 7)).rejects.toThrow(
        '영수증을 찾을 수 없습니다',
      );
    });

    it('돌려주는 값이 없다 (204)', async () => {
      updateMany.mockResolvedValue({ count: 1 });

      await expect(service.removeMine(10, 7)).resolves.toBeUndefined();
    });
  });

  // 조회·수정 중 한 곳이라도 빠뜨리면 지운 영수증이 다시 나타난다
  describe('소프트 삭제된 영수증은 어디에도 보이지 않는다', () => {
    it('목록에서 제외한다', async () => {
      findMany.mockResolvedValue([]);
      await service.findMine(10);

      expect(findMany.mock.calls[0]![0].where).toEqual({
        userId: 10,
        deletedAt: null,
      });
    });

    it('상세에서 제외한다', async () => {
      findFirst.mockResolvedValue(row());
      await service.findOneMine(10, 7);

      expect(findFirst.mock.calls[0]![0].where).toEqual({
        id: 7,
        userId: 10,
        deletedAt: null,
      });
    });

    it('수정 대상에서 제외한다', async () => {
      updateMany.mockResolvedValue({ count: 1 });
      findFirst.mockResolvedValue(row());
      await service.updateMine(10, 7, { title: 'x' });

      expect(updateMany.mock.calls[0]![0].where).toEqual({
        id: 7,
        userId: 10,
        deletedAt: null,
      });
    });

    it('응답에 deletedAt 을 내보내지 않는다', async () => {
      findFirst.mockResolvedValue(row({ deletedAt: null }));

      const found = await service.findOneMine(10, 7);

      expect('deletedAt' in found).toBe(false);
    });
  });
});

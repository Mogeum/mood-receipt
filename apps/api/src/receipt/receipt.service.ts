import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { Receipt as PublicReceipt } from '@mood-receipt/types';
import { toSlug } from '../category/category-slug.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  assertPeriod,
  assertRating,
  type CreateReceiptDto,
} from './dto/create-receipt.dto.js';
import type { UpdateReceiptDto } from './dto/update-receipt.dto.js';

/** category 를 함께 가져오는 조회 모양. 응답 변환이 이 모양을 기대한다 */
const withCategory = { category: true } satisfies Prisma.ReceiptInclude;

type ReceiptRow = Prisma.ReceiptGetPayload<{ include: typeof withCategory }>;

/**
 * 소프트 삭제된 행을 제외하는 조건.
 *
 * 조회·수정 전부에 걸어야 한다. 한 군데라도 빠지면 지운 영수증이
 * 목록이나 상세에 다시 나타난다.
 */
const alive = { deletedAt: null } satisfies Prisma.ReceiptWhereInput;

@Injectable()
export class ReceiptService {
  constructor(private readonly prisma: PrismaService) {}

  async create(
    userId: number,
    dto: CreateReceiptDto,
  ): Promise<PublicReceipt> {
    assertRating(dto.rating);
    assertPeriod(dto.viewedAt, dto.endedAt);

    try {
      const row = await this.prisma.receipt.create({
        data: {
          userId,
          categoryId: dto.categoryId,
          title: dto.title.trim(),
          viewedAt: new Date(dto.viewedAt),
          endedAt: dto.endedAt ? new Date(dto.endedAt) : null,
          place: dto.place?.trim() || null,
          menu: dto.menu?.trim() || null,
          rating: dto.rating,
          review: dto.review.trim(),
          isPublic: dto.isPublic ?? false,
        },
        include: withCategory,
      });
      return toPublic(row);
    } catch (e) {
      // 없는 카테고리를 보냈을 때. 500 이 아니라 400 으로 돌려준다
      if (
        e instanceof Prisma.PrismaClientKnownRequestError &&
        e.code === 'P2003'
      ) {
        throw new BadRequestException('존재하지 않는 카테고리입니다');
      }
      throw e;
    }
  }

  /** 내 영수증 목록. 감상일 최신순 */
  async findMine(userId: number): Promise<PublicReceipt[]> {
    const rows = await this.prisma.receipt.findMany({
      where: { userId, ...alive },
      orderBy: [{ viewedAt: 'desc' }, { id: 'desc' }],
      include: withCategory,
    });
    return rows.map(toPublic);
  }

  /**
   * 내 영수증 한 장.
   *
   * 남의 것이면 403 이 아니라 404 다. 403 은 "있긴 하다" 를 알려주므로
   * id 를 훑어 남의 기록 존재 여부를 알아낼 수 있다.
   * 조회 조건에 userId 를 넣어 애초에 찾히지 않게 한다.
   */
  async findOneMine(userId: number, id: number): Promise<PublicReceipt> {
    const row = await this.prisma.receipt.findFirst({
      where: { id, userId, ...alive },
      include: withCategory,
    });

    if (!row) {
      throw new NotFoundException('영수증을 찾을 수 없습니다');
    }
    return toPublic(row);
  }

  /**
   * 내 영수증 수정. 보낸 필드만 바꾼다.
   *
   * updateMany 를 쓰는 이유: where 에 userId 를 걸 수 있다.
   * update 는 고유 키만 받으므로 남의 것을 먼저 찾아 비교해야 하고,
   * 그 사이에 조회와 수정이 갈라진다. 바뀐 행이 0 이면 내 것이 아니다.
   */
  async updateMine(
    userId: number,
    id: number,
    dto: UpdateReceiptDto,
  ): Promise<PublicReceipt> {
    if (dto.rating !== undefined) {
      assertRating(dto.rating);
    }

    const data: Prisma.ReceiptUpdateManyMutationInput & {
      categoryId?: number;
    } = {};
    if (dto.title !== undefined) data.title = dto.title.trim();
    if (dto.viewedAt !== undefined) data.viewedAt = new Date(dto.viewedAt);
    // 빈 문자열은 "지운다" 는 뜻이다. 선택 항목이라 비울 수 있어야 한다
    if (dto.endedAt !== undefined) {
      data.endedAt = dto.endedAt ? new Date(dto.endedAt) : null;
    }
    if (dto.place !== undefined) data.place = dto.place.trim() || null;
    if (dto.menu !== undefined) data.menu = dto.menu.trim() || null;
    if (dto.rating !== undefined) data.rating = dto.rating;
    if (dto.review !== undefined) data.review = dto.review.trim();
    if (dto.isPublic !== undefined) data.isPublic = dto.isPublic;
    // updateMany 는 중첩 쓰기(connect)를 못 받는다. categoryId 는
    // 그냥 컬럼이므로 값을 직접 넣으면 된다
    if (dto.categoryId !== undefined) data.categoryId = dto.categoryId;

    // 바꿀 것이 없으면 쓰지 않는다. updateMany 가 count: 0 을 주는데
    // 그것만 보면 "없는 영수증" 과 구분되지 않는다.
    // 빈 본문을 보내지 않는 건 프론트 몫이고, 여기서는 깨지지만 않으면 된다
    if (Object.keys(data).length === 0) {
      return this.findOneMine(userId, id);
    }

    // 기간은 두 필드가 함께 성립해야 한다. 한쪽만 보내면 나머지는
    // 저장된 값과 비교해야 하므로 먼저 읽는다 —
    // endedAt 만 보냈는데 기존 viewedAt 보다 앞서는 경우를 놓치면 안 된다
    if (dto.viewedAt !== undefined || dto.endedAt !== undefined) {
      const current = await this.findOneMine(userId, id);
      const viewedAt = dto.viewedAt ?? current.viewedAt;
      const endedAt =
        dto.endedAt !== undefined ? dto.endedAt || null : current.endedAt;
      assertPeriod(viewedAt, endedAt);
    }

    try {
      const { count } = await this.prisma.receipt.updateMany({
        where: { id, userId, ...alive },
        data,
      });

      // 남의 것이거나 없는 id. 둘을 구분해 알려주지 않는다
      if (count === 0) {
        throw new NotFoundException('영수증을 찾을 수 없습니다');
      }
    } catch (e) {
      if (
        e instanceof Prisma.PrismaClientKnownRequestError &&
        e.code === 'P2003'
      ) {
        throw new BadRequestException('존재하지 않는 카테고리입니다');
      }
      throw e;
    }

    return this.findOneMine(userId, id);
  }

  /**
   * 내 영수증 삭제. 행을 지우지 않고 deletedAt 을 찍는다.
   *
   * 이미 지운 것을 또 지우면 404 다 — alive 조건에 걸려 count 가 0 이 된다.
   */
  async removeMine(userId: number, id: number): Promise<void> {
    const { count } = await this.prisma.receipt.updateMany({
      where: { id, userId, ...alive },
      data: { deletedAt: new Date() },
    });

    if (count === 0) {
      throw new NotFoundException('영수증을 찾을 수 없습니다');
    }
  }
}

/** Prisma 행을 공유 타입으로. Date 는 JSON 직렬화 전에 문자열로 바꾼다 */
function toPublic(row: ReceiptRow): PublicReceipt {
  return {
    id: row.id,
    title: row.title,
    viewedAt: row.viewedAt.toISOString().slice(0, 10),
    // 기간이 없는 영수증이 대부분이다. null 이면 화면이 하루로 그린다
    endedAt: row.endedAt ? row.endedAt.toISOString().slice(0, 10) : null,
    place: row.place,
    menu: row.menu,
    rating: row.rating,
    review: row.review,
    imageUrl: row.imageUrl,
    isPublic: row.isPublic,
    createdAt: row.createdAt.toISOString(),
    category: {
      id: row.category.id,
      slug: toSlug(row.category.slug),
      name: row.category.name,
      order: row.category.order,
    },
  };
}


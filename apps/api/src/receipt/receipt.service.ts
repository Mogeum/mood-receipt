import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { Receipt as PublicReceipt } from '@mood-receipt/types';
import { toSlug } from '../category/category-slug.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { assertRating, type CreateReceiptDto } from './dto/create-receipt.dto.js';

/** category 를 함께 가져오는 조회 모양. 응답 변환이 이 모양을 기대한다 */
const withCategory = { category: true } satisfies Prisma.ReceiptInclude;

type ReceiptRow = Prisma.ReceiptGetPayload<{ include: typeof withCategory }>;

@Injectable()
export class ReceiptService {
  constructor(private readonly prisma: PrismaService) {}

  async create(
    userId: number,
    dto: CreateReceiptDto,
  ): Promise<PublicReceipt> {
    assertRating(dto.rating);

    try {
      const row = await this.prisma.receipt.create({
        data: {
          userId,
          categoryId: dto.categoryId,
          title: dto.title.trim(),
          viewedAt: new Date(dto.viewedAt),
          place: dto.place?.trim() || null,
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
      where: { userId },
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
      where: { id, userId },
      include: withCategory,
    });

    if (!row) {
      throw new NotFoundException('영수증을 찾을 수 없습니다');
    }
    return toPublic(row);
  }
}

/** Prisma 행을 공유 타입으로. Date 는 JSON 직렬화 전에 문자열로 바꾼다 */
function toPublic(row: ReceiptRow): PublicReceipt {
  return {
    id: row.id,
    title: row.title,
    viewedAt: row.viewedAt.toISOString().slice(0, 10),
    place: row.place,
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


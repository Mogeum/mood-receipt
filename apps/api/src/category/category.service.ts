import { Injectable } from '@nestjs/common';
import type { Category } from '@mood-receipt/types';
import { PrismaService } from '../prisma/prisma.service.js';
import { toSlug } from './category-slug.js';

@Injectable()
export class CategoryService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(): Promise<Category[]> {
    const rows = await this.prisma.category.findMany({
      orderBy: { order: 'asc' },
    });
    return rows.map((row) => ({
      id: row.id,
      slug: toSlug(row.slug),
      name: row.name,
      order: row.order,
    }));
  }
}

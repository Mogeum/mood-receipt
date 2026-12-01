import { Controller, Get } from '@nestjs/common';
import type { Category } from '@mood-receipt/types';
import { CategoryService } from './category.service.js';

@Controller('categories')
export class CategoryController {
  constructor(private readonly categories: CategoryService) {}

  /** 작성 화면의 카테고리 선택지. id 가 환경마다 다르므로 하드코딩하지 않는다 */
  @Get()
  async findAll(): Promise<Category[]> {
    return this.categories.findAll();
  }
}

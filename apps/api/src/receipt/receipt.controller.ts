import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import type { Receipt as PublicReceipt } from '@mood-receipt/types';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import type { AuthUser } from '../auth/jwt.strategy.js';
import { CreateReceiptDto } from './dto/create-receipt.dto.js';
import { UpdateReceiptDto } from './dto/update-receipt.dto.js';
import { ReceiptService } from './receipt.service.js';

@Controller('receipts')
@UseGuards(JwtAuthGuard)
export class ReceiptController {
  constructor(private readonly receipts: ReceiptService) {}

  @Post()
  async create(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateReceiptDto,
  ): Promise<PublicReceipt> {
    return this.receipts.create(user.id, dto);
  }

  @Get()
  async findMine(@CurrentUser() user: AuthUser): Promise<PublicReceipt[]> {
    return this.receipts.findMine(user.id);
  }

  /**
   * 내 영수증 한 장. 남의 것이거나 없으면 404.
   *
   * ParseIntPipe 가 숫자가 아닌 id 를 400 으로 막는다.
   * 없으면 Prisma 에 문자열이 넘어가 500 이 된다.
   */
  @Get(':id')
  async findOne(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<PublicReceipt> {
    return this.receipts.findOneMine(user.id, id);
  }

  /** 내 영수증 수정. 보낸 필드만 바뀐다. 남의 것이거나 없으면 404 */
  @Patch(':id')
  async update(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateReceiptDto,
  ): Promise<PublicReceipt> {
    return this.receipts.updateMine(user.id, id, dto);
  }

  /**
   * 내 영수증 삭제. 본문 없이 204.
   *
   * 프론트는 삭제 성공 알림만 띄우므로 지워진 내용을 돌려줄 필요가 없다.
   */
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<void> {
    await this.receipts.removeMine(user.id, id);
  }
}

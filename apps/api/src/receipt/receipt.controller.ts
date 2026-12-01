import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import type { Receipt as PublicReceipt } from '@mood-receipt/types';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import type { AuthUser } from '../auth/jwt.strategy.js';
import { CreateReceiptDto } from './dto/create-receipt.dto.js';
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
}

import {
  IsBoolean,
  IsDateString,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { isValidRating } from '@mood-receipt/types';
import { BadRequestException } from '@nestjs/common';

export class CreateReceiptDto {
  @IsString()
  @MinLength(1, { message: '제목을 입력해주세요' })
  @MaxLength(200)
  title!: string;

  /** YYYY-MM-DD */
  @IsDateString({}, { message: '감상일 형식이 올바르지 않습니다' })
  viewedAt!: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  place?: string;

  @IsNumber({}, { message: '별점은 숫자여야 합니다' })
  rating!: number;

  @IsString()
  @MinLength(1, { message: '감상을 입력해주세요' })
  @MaxLength(500)
  review!: string;

  @IsOptional()
  @IsBoolean()
  isPublic?: boolean;

  @IsInt({ message: '카테고리를 선택해주세요' })
  @Min(1)
  categoryId!: number;
}

/**
 * 별점은 0.5 단위 규칙이 있어 데코레이터로 표현되지 않는다.
 * 공유 타입의 isValidRating 을 그대로 쓴다 — DB CHECK 제약과 같은 규칙.
 */
export function assertRating(rating: number): void {
  if (!isValidRating(rating)) {
    throw new BadRequestException('별점은 0~5 사이 0.5 단위여야 합니다');
  }
}

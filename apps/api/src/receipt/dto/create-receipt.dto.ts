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
import { isValidPeriod, isValidRating } from '@mood-receipt/types';
import { BadRequestException } from '@nestjs/common';

export class CreateReceiptDto {
  @IsString()
  @MinLength(1, { message: '제목을 입력해주세요' })
  @MaxLength(200)
  title!: string;

  /** YYYY-MM-DD */
  @IsDateString({}, { message: '감상일 형식이 올바르지 않습니다' })
  viewedAt!: string;

  /**
   * 종료일. 책의 "읽은 기간" 처럼 여러 날에 걸친 경험에만 보낸다.
   * viewedAt 보다 앞설 수 없다 — assertPeriod 로 확인한다.
   */
  @IsOptional()
  @IsDateString({}, { message: '종료일 형식이 올바르지 않습니다' })
  endedAt?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  place?: string;

  /** 카페에서 마신 것·먹은 것 */
  @IsOptional()
  @IsString()
  @MaxLength(200)
  menu?: string;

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

/**
 * 기간이 거꾸로가 아닌지. 두 필드를 함께 봐야 하므로 데코레이터로 표현되지 않는다.
 * 공유 타입의 isValidPeriod 를 그대로 쓴다 — DB CHECK 제약과 같은 규칙.
 *
 * 종료일이 없으면 통과한다. 같은 날은 허용한다 (하루에 다 읽은 책).
 */
export function assertPeriod(viewedAt: string, endedAt?: string | null): void {
  if (!isValidPeriod(viewedAt, endedAt)) {
    throw new BadRequestException('종료일이 시작일보다 앞설 수 없습니다');
  }
}

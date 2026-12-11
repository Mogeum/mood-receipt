import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { MenuItemDto } from './menu-item.dto.js';
import {
  MAX_AUTHOR,
  MAX_MENU_ITEMS,
  isValidAuthor,
  isValidPeriod,
  isValidRating,
  usesAuthor,
  type CategorySlug,
} from '@mood-receipt/types';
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

  /**
   * 책의 저자. 책이면 필수다 — assertAuthor 로 확인한다.
   * 그 외 카테고리에서는 보내지 않아도 되고, 서버가 빈 문자열로 채운다.
   */
  @IsOptional()
  @IsString()
  @MaxLength(MAX_AUTHOR)
  author?: string;

  /** 카페 메뉴 품목. 보낸 순서대로 저장된다 */
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(MAX_MENU_ITEMS, {
    message: `품목은 ${MAX_MENU_ITEMS}개까지 넣을 수 있습니다`,
  })
  @ValidateNested({ each: true })
  @Type(() => MenuItemDto)
  menuItems?: MenuItemDto[];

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

/**
 * 저자를 쓰는 카테고리(책)에서는 저자가 필수다.
 *
 * DB 는 `author` 가 NOT NULL 인 것만 보장한다 — 빈 문자열은 통과한다.
 * "책이면 비어 있을 수 없다" 는 여기서 막는다.
 * 공백만 넣어 우회하지 못하게 isValidAuthor 가 trim 후 본다.
 */
export function assertAuthor(slug: CategorySlug, author?: string): void {
  if (!usesAuthor(slug)) return;
  if (!isValidAuthor(author)) {
    throw new BadRequestException('저자를 입력해주세요');
  }
}

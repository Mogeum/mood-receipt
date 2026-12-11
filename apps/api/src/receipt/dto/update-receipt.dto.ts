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
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { MAX_AUTHOR, MAX_MENU_ITEMS } from '@mood-receipt/types';
import { MenuItemDto } from './menu-item.dto.js';

/**
 * 영수증 수정. 보낸 필드만 바꾼다.
 *
 * 생성 DTO 를 Partial 로 돌려쓰지 않고 따로 둔다 —
 * `place` 만 빈 문자열을 허용해야 해서 규칙이 다르다.
 *
 * 카테고리는 비울 수 없다. 보내면 다른 카테고리로 바뀔 뿐이다.
 */
export class UpdateReceiptDto {
  @IsOptional()
  @IsString()
  @MinLength(1, { message: '제목을 입력해주세요' })
  @MaxLength(200)
  title?: string;

  /** YYYY-MM-DD */
  @IsOptional()
  @IsDateString({}, { message: '감상일 형식이 올바르지 않습니다' })
  viewedAt?: string;

  /**
   * 종료일. 빈 문자열을 보내면 지운다 — 책을 다른 카테고리로 바꾸거나
   * 기간을 잘못 넣었을 때 비울 수 있어야 한다.
   * 날짜 형식 검사는 값이 있을 때만 한다.
   */
  @IsOptional()
  @ValidateIf((_, value) => value !== '')
  @IsDateString({}, { message: '종료일 형식이 올바르지 않습니다' })
  endedAt?: string;

  /** 빈 문자열을 보내면 지운다. 선택 항목이라 비울 수 있어야 한다 */
  @IsOptional()
  @IsString()
  @MaxLength(100)
  place?: string;

  /** 책의 저자. 책으로 바꾸거나 책을 고칠 때는 비울 수 없다 */
  @IsOptional()
  @IsString()
  @MaxLength(MAX_AUTHOR)
  author?: string;

  /**
   * 카페 메뉴 품목. 보낸 배열로 **통째로 바꾼다** (부분 수정이 아니다).
   * 빈 배열을 보내면 품목을 전부 지운다.
   */
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(MAX_MENU_ITEMS, {
    message: `품목은 ${MAX_MENU_ITEMS}개까지 넣을 수 있습니다`,
  })
  @ValidateNested({ each: true })
  @Type(() => MenuItemDto)
  menuItems?: MenuItemDto[];

  @IsOptional()
  @IsNumber({}, { message: '별점은 숫자여야 합니다' })
  rating?: number;

  @IsOptional()
  @IsString()
  @MinLength(1, { message: '감상을 입력해주세요' })
  @MaxLength(500)
  review?: string;

  @IsOptional()
  @IsBoolean()
  isPublic?: boolean;

  @IsOptional()
  @IsInt({ message: '카테고리를 선택해주세요' })
  @Min(1)
  categoryId?: number;
}

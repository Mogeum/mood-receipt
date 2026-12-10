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
  ValidateIf,
} from 'class-validator';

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

  /** 카페에서 마신 것·먹은 것. 빈 문자열을 보내면 지운다 */
  @IsOptional()
  @IsString()
  @MaxLength(200)
  menu?: string;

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

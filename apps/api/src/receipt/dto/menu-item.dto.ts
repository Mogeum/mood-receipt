import { IsInt, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';
import { MAX_MENU_NAME, MAX_MENU_QUANTITY } from '@mood-receipt/types';

/**
 * 영수증 품목 한 줄.
 *
 * 수량은 DB CHECK(menu_items_quantity_positive_check)와 같은 규칙으로 막는다.
 *
 * 이름은 다르다. `@MinLength(1)` 은 공백만인 문자열을 통과시키고(길이가 있다),
 * 서비스의 `toMenuRows` 가 trim 후 그 줄을 **버린다** — 거부하지 않는다.
 * 품목 입력은 줄을 추가·삭제하는 방식이라 빈 줄이 남는 것이 정상적인 사용
 * 흐름이고, 400 을 띄우면 무엇을 지우라는 것인지 알기 어렵다.
 * DB CHECK(menu_items_name_not_blank_check)는 앞단이 뚫렸을 때를 위해 남긴다.
 */
export class MenuItemDto {
  @IsString()
  @MinLength(1, { message: '품목명을 입력해주세요' })
  @MaxLength(MAX_MENU_NAME)
  name!: string;

  @IsInt({ message: '수량은 정수여야 합니다' })
  @Min(1, { message: '수량은 1 이상이어야 합니다' })
  @Max(MAX_MENU_QUANTITY)
  quantity!: number;
}

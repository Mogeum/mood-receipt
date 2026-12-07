import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';

/** 비밀번호 최소 길이. 프론트 검증도 같은 값을 쓴다 */
export const MIN_PASSWORD = 8;
export const MAX_PASSWORD = 72; // bcrypt 는 72바이트를 넘으면 잘라버린다
export const MAX_NAME = 20;

export class SignupDto {
  @IsEmail({}, { message: '이메일 형식이 올바르지 않습니다' })
  email!: string;

  @IsString()
  @MinLength(MIN_PASSWORD, {
    message: `비밀번호는 ${MIN_PASSWORD}자 이상이어야 합니다`,
  })
  @MaxLength(MAX_PASSWORD, {
    message: `비밀번호는 ${MAX_PASSWORD}자까지 쓸 수 있습니다`,
  })
  password!: string;

  @IsString()
  @MinLength(1, { message: '이름을 입력해주세요' })
  @MaxLength(MAX_NAME, { message: `이름은 ${MAX_NAME}자까지 쓸 수 있습니다` })
  name!: string;
}

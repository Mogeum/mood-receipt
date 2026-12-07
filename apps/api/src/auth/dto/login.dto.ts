import { IsEmail, IsString, MinLength } from 'class-validator';

/**
 * 로그인은 길이 규칙을 두지 않는다.
 * 가입 규칙이 바뀌어도 기존 사용자가 못 들어오면 안 된다.
 */
export class LoginDto {
  @IsEmail({}, { message: '이메일 형식이 올바르지 않습니다' })
  email!: string;

  @IsString()
  @MinLength(1, { message: '비밀번호를 입력해주세요' })
  password!: string;
}

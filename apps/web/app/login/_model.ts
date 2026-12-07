/** 백엔드 DTO 와 같은 규칙. 한쪽만 바뀌면 통과한 값이 400 으로 돌아온다 */
export const MIN_PASSWORD = 8;
export const MAX_PASSWORD = 72; // bcrypt 는 72바이트를 넘으면 잘라버린다
export const MAX_NAME = 20;

export interface LoginForm {
  email: string;
  password: string;
}

export interface SignupForm extends LoginForm {
  name: string;
}

/**
 * 이메일 모양 검사.
 *
 * 완벽하게 거르려 하지 않는다 — 최종 판정은 백엔드가 한다.
 * 오타를 바로 알려주는 용도다.
 */
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const validateLogin = (form: LoginForm): string | null => {
  if (!form.email.trim()) return "이메일을 입력해주세요";
  if (!EMAIL.test(form.email.trim())) return "이메일 형식이 올바르지 않습니다";
  if (!form.password) return "비밀번호를 입력해주세요";
  return null;
};

export const validateSignup = (form: SignupForm): string | null => {
  if (!form.name.trim()) return "이름을 입력해주세요";
  if (form.name.length > MAX_NAME)
    return `이름은 ${MAX_NAME}자까지 쓸 수 있습니다`;

  const emailError = validateLogin(form);
  if (emailError) return emailError;

  // 로그인과 달리 가입은 길이 규칙을 건다
  if (form.password.length < MIN_PASSWORD)
    return `비밀번호는 ${MIN_PASSWORD}자 이상이어야 합니다`;
  if (form.password.length > MAX_PASSWORD)
    return `비밀번호는 ${MAX_PASSWORD}자까지 쓸 수 있습니다`;

  return null;
};

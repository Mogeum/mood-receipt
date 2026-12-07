import { describe, expect, it } from "vitest";
import {
  MAX_NAME,
  MAX_PASSWORD,
  MIN_PASSWORD,
  validateLogin,
  validateSignup,
  type LoginForm,
  type SignupForm,
} from "../_model";

const loginForm = (over: Partial<LoginForm> = {}): LoginForm => ({
  email: "me@test.com",
  password: "secret123",
  ...over,
});

const signupForm = (over: Partial<SignupForm> = {}): SignupForm => ({
  email: "me@test.com",
  password: "secret123",
  name: "모겸",
  ...over,
});

describe("validateLogin", () => {
  it("정상 입력은 null", () => {
    expect(validateLogin(loginForm())).toBeNull();
  });

  describe("빈 데이터", () => {
    it("이메일이 없으면 막는다", () => {
      expect(validateLogin(loginForm({ email: "" }))).toBe(
        "이메일을 입력해주세요",
      );
    });

    it("이메일이 공백뿐이어도 막는다", () => {
      expect(validateLogin(loginForm({ email: "   " }))).toBe(
        "이메일을 입력해주세요",
      );
    });

    it("비밀번호가 없으면 막는다", () => {
      expect(validateLogin(loginForm({ password: "" }))).toBe(
        "비밀번호를 입력해주세요",
      );
    });
  });

  describe("에러 응답: 이메일 형식", () => {
    it.each(["notanemail", "no@domain", "@no.com", "a b@c.com"])(
      "%s 는 막는다",
      (email) => {
        expect(validateLogin(loginForm({ email }))).toBe(
          "이메일 형식이 올바르지 않습니다",
        );
      },
    );

    it("앞뒤 공백은 떼고 본다", () => {
      expect(validateLogin(loginForm({ email: "  me@test.com  " }))).toBeNull();
    });
  });

  // 로그인은 길이 규칙을 두지 않는다 — 가입 규칙이 바뀌어도 기존 사용자가
  // 못 들어오면 안 된다
  it("짧은 비밀번호도 로그인은 시도할 수 있다", () => {
    expect(validateLogin(loginForm({ password: "1" }))).toBeNull();
  });
});

describe("validateSignup", () => {
  it("정상 입력은 null", () => {
    expect(validateSignup(signupForm())).toBeNull();
  });

  describe("빈 데이터", () => {
    it("이름이 없으면 막는다", () => {
      expect(validateSignup(signupForm({ name: "" }))).toBe(
        "이름을 입력해주세요",
      );
    });

    it("이름이 공백뿐이어도 막는다", () => {
      expect(validateSignup(signupForm({ name: "   " }))).toBe(
        "이름을 입력해주세요",
      );
    });

    it("이메일·비밀번호 검사도 함께 돈다", () => {
      expect(validateSignup(signupForm({ email: "" }))).toBe(
        "이메일을 입력해주세요",
      );
    });
  });

  describe("에러 응답: 비밀번호 길이", () => {
    it(`${MIN_PASSWORD}자 미만이면 막는다`, () => {
      expect(validateSignup(signupForm({ password: "1234567" }))).toBe(
        `비밀번호는 ${MIN_PASSWORD}자 이상이어야 합니다`,
      );
    });

    it(`${MAX_PASSWORD}자를 넘으면 막는다`, () => {
      expect(
        validateSignup(signupForm({ password: "a".repeat(MAX_PASSWORD + 1) })),
      ).toBe(`비밀번호는 ${MAX_PASSWORD}자까지 쓸 수 있습니다`);
    });

    it("이름이 길면 막는다", () => {
      expect(
        validateSignup(signupForm({ name: "가".repeat(MAX_NAME + 1) })),
      ).toBe(`이름은 ${MAX_NAME}자까지 쓸 수 있습니다`);
    });
  });

  describe("경계값", () => {
    it(`비밀번호가 정확히 ${MIN_PASSWORD}자면 통과`, () => {
      expect(
        validateSignup(signupForm({ password: "a".repeat(MIN_PASSWORD) })),
      ).toBeNull();
    });

    it(`비밀번호가 정확히 ${MAX_PASSWORD}자면 통과`, () => {
      expect(
        validateSignup(signupForm({ password: "a".repeat(MAX_PASSWORD) })),
      ).toBeNull();
    });

    it(`이름이 정확히 ${MAX_NAME}자면 통과`, () => {
      expect(
        validateSignup(signupForm({ name: "가".repeat(MAX_NAME) })),
      ).toBeNull();
    });
  });

  // 백엔드 DTO 와 숫자가 어긋나면 화면은 통과시키고 서버가 400 을 준다
  it("길이 규칙이 백엔드 DTO 와 같다", () => {
    expect(MIN_PASSWORD).toBe(8);
    expect(MAX_PASSWORD).toBe(72);
    expect(MAX_NAME).toBe(20);
  });
});

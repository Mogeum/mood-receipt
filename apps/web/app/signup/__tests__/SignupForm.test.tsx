import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SignupForm as Form } from "@/app/login/_model";

const mutate = vi.fn();
const isPending = { value: false };

vi.mock("@/app/login/_hooks", () => ({
  useSignup: () => ({ mutate, isPending: isPending.value }),
}));

const SignupForm = (await import("../_components/SignupForm")).default;

const fill = (over: Partial<Form> = {}) => {
  const form = {
    name: "모겸",
    email: "me@test.com",
    password: "secret123",
    ...over,
  };
  fireEvent.change(screen.getByLabelText("이름"), {
    target: { value: form.name },
  });
  fireEvent.change(screen.getByLabelText("이메일"), {
    target: { value: form.email },
  });
  fireEvent.change(screen.getByLabelText("비밀번호"), {
    target: { value: form.password },
  });
};

const submit = () =>
  fireEvent.click(screen.getByRole("button", { name: "가입하기" }));

const sent = (): Form => {
  expect(mutate).toHaveBeenCalledTimes(1);
  return mutate.mock.calls[0][0] as Form;
};

beforeEach(() => {
  mutate.mockClear();
  isPending.value = false;
});

describe("회원가입 폼", () => {
  it("이름·이메일·비밀번호를 보낸다", () => {
    render(<SignupForm />);
    fill();
    submit();

    expect(sent()).toEqual({
      name: "모겸",
      email: "me@test.com",
      password: "secret123",
    });
  });

  it("비밀번호는 가려서 입력받는다", () => {
    render(<SignupForm />);
    expect(screen.getByLabelText("비밀번호")).toHaveAttribute(
      "type",
      "password",
    );
  });

  // 브라우저가 "이미 쓰던 비밀번호" 를 채우면 안 된다
  it("새 비밀번호로 자동완성을 건다", () => {
    render(<SignupForm />);
    expect(screen.getByLabelText("비밀번호")).toHaveAttribute(
      "autocomplete",
      "new-password",
    );
  });

  describe("빈 데이터", () => {
    it("아무것도 안 넣으면 보내지 않는다", () => {
      render(<SignupForm />);
      submit();

      expect(mutate).not.toHaveBeenCalled();
      expect(screen.getByText("이름을 입력해주세요")).toBeInTheDocument();
    });

    it("이메일이 비면 막는다", () => {
      render(<SignupForm />);
      fill({ email: "" });
      submit();

      expect(mutate).not.toHaveBeenCalled();
      expect(screen.getByText("이메일을 입력해주세요")).toBeInTheDocument();
    });
  });

  describe("에러 응답", () => {
    it("비밀번호가 8자 미만이면 막는다", () => {
      render(<SignupForm />);
      fill({ password: "1234567" });
      submit();

      expect(mutate).not.toHaveBeenCalled();
      expect(
        screen.getByText("비밀번호는 8자 이상이어야 합니다"),
      ).toBeInTheDocument();
    });

    it("이메일 형식이 틀리면 막는다", () => {
      render(<SignupForm />);
      fill({ email: "notanemail" });
      submit();

      expect(mutate).not.toHaveBeenCalled();
      expect(
        screen.getByText("이메일 형식이 올바르지 않습니다"),
      ).toBeInTheDocument();
    });
  });

  describe("경계값", () => {
    it("비밀번호가 정확히 8자면 보낸다", () => {
      render(<SignupForm />);
      fill({ password: "12345678" });
      submit();

      expect(sent().password).toBe("12345678");
    });
  });

  describe("보내는 중", () => {
    it("버튼 문구가 바뀌고 입력이 잠긴다", () => {
      isPending.value = true;
      render(<SignupForm />);

      expect(screen.getByRole("button", { name: "만드는 중…" })).toBeDisabled();
      expect(screen.getByLabelText("이름")).toBeDisabled();
    });
  });

  it("로그인으로 돌아갈 수 있다", () => {
    render(<SignupForm />);
    expect(screen.getByRole("link", { name: "로그인" })).toHaveAttribute(
      "href",
      "/login",
    );
  });

  // 가입 화면에 구글 버튼은 두지 않는다 — 로그인 화면에 있고,
  // 구글은 가입과 로그인이 같은 경로다
  it("구글 버튼은 두지 않는다", () => {
    render(<SignupForm />);
    expect(screen.queryByRole("link", { name: /구글/ })).toBeNull();
  });
});

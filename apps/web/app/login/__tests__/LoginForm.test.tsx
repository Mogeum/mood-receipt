import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { LoginForm as Form } from "../_model";

const mutate = vi.fn();
const isPending = { value: false };

vi.mock("../_hooks", () => ({
  useLogin: () => ({ mutate, isPending: isPending.value }),
}));

const LoginForm = (await import("../_components/LoginForm")).default;

const fill = (email: string, password: string) => {
  fireEvent.change(screen.getByLabelText("이메일"), {
    target: { value: email },
  });
  fireEvent.change(screen.getByLabelText("비밀번호"), {
    target: { value: password },
  });
};

const submit = () =>
  fireEvent.click(screen.getByRole("button", { name: "로그인" }));

const sent = (): Form => {
  expect(mutate).toHaveBeenCalledTimes(1);
  return mutate.mock.calls[0][0] as Form;
};

beforeEach(() => {
  mutate.mockClear();
  isPending.value = false;
});

describe("로그인 폼", () => {
  it("이메일과 비밀번호를 보낸다", () => {
    render(<LoginForm />);
    fill("me@test.com", "secret123");
    submit();

    expect(sent()).toEqual({ email: "me@test.com", password: "secret123" });
  });

  it("비밀번호는 가려서 입력받는다", () => {
    render(<LoginForm />);
    expect(screen.getByLabelText("비밀번호")).toHaveAttribute(
      "type",
      "password",
    );
  });

  describe("빈 데이터", () => {
    it("아무것도 안 넣으면 보내지 않는다", () => {
      render(<LoginForm />);
      submit();

      expect(mutate).not.toHaveBeenCalled();
      expect(screen.getByText("이메일을 입력해주세요")).toBeInTheDocument();
    });

    it("비밀번호만 비어도 막는다", () => {
      render(<LoginForm />);
      fill("me@test.com", "");
      submit();

      expect(mutate).not.toHaveBeenCalled();
      expect(screen.getByText("비밀번호를 입력해주세요")).toBeInTheDocument();
    });
  });

  describe("에러 응답", () => {
    it("이메일 형식이 틀리면 보내지 않는다", () => {
      render(<LoginForm />);
      fill("notanemail", "secret123");
      submit();

      expect(mutate).not.toHaveBeenCalled();
      expect(
        screen.getByText("이메일 형식이 올바르지 않습니다"),
      ).toBeInTheDocument();
    });
  });

  describe("보내는 중", () => {
    it("버튼 문구가 바뀌고 입력이 잠긴다", () => {
      isPending.value = true;
      render(<LoginForm />);

      expect(
        screen.getByRole("button", { name: "들어가는 중…" }),
      ).toBeDisabled();
      expect(screen.getByLabelText("이메일")).toBeDisabled();
    });
  });

  describe("다른 길", () => {
    it("구글 로그인은 전체 페이지 이동이다 (fetch 불가)", () => {
      render(<LoginForm />);
      const google = screen.getByRole("link", { name: "구글로 계속하기" });

      expect(google).toHaveAttribute("href", "/auth/google");
    });

    it("회원가입으로 갈 수 있다", () => {
      render(<LoginForm />);
      expect(screen.getByRole("link", { name: "회원가입" })).toHaveAttribute(
        "href",
        "/signup",
      );
    });
  });
});

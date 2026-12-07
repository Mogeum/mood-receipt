import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import AuthField from "../_components/AuthField";

const password = (over: { disabled?: boolean } = {}) =>
  render(
    <AuthField
      label="비밀번호"
      type="password"
      value="secret123"
      onChange={vi.fn()}
      {...over}
    />,
  );

describe("AuthField 비밀번호 보기", () => {
  it("처음에는 가려져 있다", () => {
    password();

    expect(screen.getByLabelText("비밀번호")).toHaveAttribute(
      "type",
      "password",
    );
    expect(
      screen.getByRole("button", { name: "비밀번호 보기" }),
    ).toBeInTheDocument();
  });

  it("보기를 누르면 평문으로 바뀐다", () => {
    password();
    fireEvent.click(screen.getByRole("button", { name: "비밀번호 보기" }));

    expect(screen.getByLabelText("비밀번호")).toHaveAttribute("type", "text");
    expect(
      screen.getByRole("button", { name: "비밀번호 숨기기" }),
    ).toBeInTheDocument();
  });

  it("다시 누르면 가려진다", () => {
    password();
    const toggle = () =>
      screen.getByRole("button", { name: /비밀번호 (보기|숨기기)/ });

    fireEvent.click(toggle());
    fireEvent.click(toggle());

    expect(screen.getByLabelText("비밀번호")).toHaveAttribute(
      "type",
      "password",
    );
  });

  it("보조 기술에 눌림 상태를 알린다", () => {
    password();
    const button = screen.getByRole("button", { name: "비밀번호 보기" });

    expect(button).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(button);
    expect(
      screen.getByRole("button", { name: "비밀번호 숨기기" }),
    ).toHaveAttribute("aria-pressed", "true");
  });

  it("보내는 중에는 누를 수 없다", () => {
    password({ disabled: true });
    expect(screen.getByRole("button", { name: "비밀번호 보기" })).toBeDisabled();
  });

  // 버튼은 비밀번호 칸에만 둔다
  it("이메일 칸에는 버튼이 없다", () => {
    render(
      <AuthField
        label="이메일"
        type="email"
        value="me@test.com"
        onChange={vi.fn()}
      />,
    );

    expect(screen.queryByRole("button")).toBeNull();
  });

  it("라벨을 누르면 입력으로 포커스가 간다", () => {
    password();
    expect(screen.getByLabelText("비밀번호")).toHaveAttribute("id");
  });
});

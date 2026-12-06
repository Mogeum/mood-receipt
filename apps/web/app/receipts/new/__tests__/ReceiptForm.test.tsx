import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Category, CreateReceiptBody } from "@mood-receipt/types";

const mutate = vi.fn();

vi.mock("../_hooks", () => ({
  useCreateReceipt: () => ({ mutate, isPending: false }),
}));

// 폼이 모드를 받으면서 수정 훅도 함께 부른다 (훅은 조건부 호출 불가).
// 작성 화면에서는 mutate 를 쓰지 않지만 훅 자체는 돌아간다
vi.mock("../../[id]/_hooks", () => ({
  useUpdateReceipt: () => ({ mutate: vi.fn(), isPending: false }),
  useDeleteReceipt: () => ({ mutate: vi.fn(), isPending: false }),
}));

const ReceiptForm = (await import("../_components/ReceiptForm")).default;

const categories: Category[] = [
  { id: 2, slug: "movie", name: "영화", order: 1 },
  { id: 3, slug: "exhibition", name: "전시", order: 2 },
];

/** 발행 버튼을 누를 수 있을 만큼만 채운다 */
const fill = () => {
  fireEvent.change(screen.getByLabelText("제목"), {
    target: { value: "듄 파트2" },
  });
  fireEvent.change(screen.getByLabelText("감상"), {
    target: { value: "모래가 좋았다" },
  });
};

const publish = () =>
  fireEvent.click(screen.getByRole("button", { name: "발행하기" }));

const submitted = (): CreateReceiptBody => {
  expect(mutate).toHaveBeenCalledTimes(1);
  return mutate.mock.calls[0][0] as CreateReceiptBody;
};

beforeEach(() => mutate.mockClear());

describe("공개 여부 선택", () => {
  it("기본은 비공개다", () => {
    render(<ReceiptForm categories={categories} />);

    expect(screen.getByRole("checkbox")).not.toBeChecked();
    expect(screen.getByText("나만 보기")).toBeInTheDocument();
  });

  it("켜지 않으면 비공개로 보낸다", () => {
    render(<ReceiptForm categories={categories} />);

    fill();
    publish();

    expect(submitted().isPublic).toBe(false);
  });

  it("켜면 공개로 보낸다", () => {
    render(<ReceiptForm categories={categories} />);

    fireEvent.click(screen.getByRole("checkbox"));
    fill();
    publish();

    expect(submitted().isPublic).toBe(true);
  });

  it("켜면 안내 문구가 바뀐다", () => {
    render(<ReceiptForm categories={categories} />);

    fireEvent.click(screen.getByRole("checkbox"));

    expect(screen.getByRole("checkbox")).toBeChecked();
    expect(screen.getByText("링크로 공유 가능")).toBeInTheDocument();
    expect(screen.queryByText("나만 보기")).toBeNull();
  });

  it("다시 끄면 비공개로 돌아온다", () => {
    render(<ReceiptForm categories={categories} />);

    const toggle = screen.getByRole("checkbox");
    fireEvent.click(toggle);
    fireEvent.click(toggle);

    fill();
    publish();

    expect(submitted().isPublic).toBe(false);
  });

  it("빈 데이터: 검증에 걸리면 아무것도 보내지 않는다", () => {
    render(<ReceiptForm categories={categories} />);

    publish(); // 제목·감상 없이

    expect(mutate).not.toHaveBeenCalled();
    expect(screen.getByText("제목을 입력해주세요")).toBeInTheDocument();
  });
});

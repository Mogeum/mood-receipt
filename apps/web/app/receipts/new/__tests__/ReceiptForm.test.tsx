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
  { id: 4, slug: "book", name: "책", order: 3 },
  { id: 6, slug: "cafe", name: "카페", order: 5 },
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

/** 카테고리 버튼을 누른다 */
const pick = (name: string) =>
  fireEvent.click(screen.getByRole("button", { name }));

/** 책은 저자가 필수다. 기간 테스트처럼 저자가 관심사가 아닐 때 쓴다 */
const fillAuthor = (value = "한강") =>
  fireEvent.change(screen.getByLabelText("저자"), { target: { value } });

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

describe("카테고리별 날짜 칸", () => {

  it("카테고리에 따라 날짜 칸 이름이 바뀐다", () => {
    render(<ReceiptForm categories={categories} />);

    expect(screen.getByText("관람일")).toBeInTheDocument();

    pick("카페");
    expect(screen.getByText("방문일")).toBeInTheDocument();

    pick("책");
    expect(screen.getByText("읽은 기간")).toBeInTheDocument();
  });

  it("기간을 쓰지 않는 카테고리에는 하루/기간 토글이 없다", () => {
    render(<ReceiptForm categories={categories} />);

    expect(
      screen.queryByRole("group", { name: "하루 또는 기간" }),
    ).not.toBeInTheDocument();
  });

  it("책을 고르면 하루/기간을 고를 수 있다", () => {
    render(<ReceiptForm categories={categories} />);
    pick("책");

    expect(
      screen.getByRole("group", { name: "하루 또는 기간" }),
    ).toBeInTheDocument();
    // 기본은 하루다 — 날짜 칸이 하나뿐이다
    expect(screen.getByText("읽은 날짜")).toBeInTheDocument();
    expect(screen.queryByText("종료 날짜")).not.toBeInTheDocument();
  });

  it("기간을 켜면 시작·종료 두 칸이 된다", () => {
    render(<ReceiptForm categories={categories} />);
    pick("책");
    pick("기간");

    expect(screen.getByText("시작 날짜")).toBeInTheDocument();
    expect(screen.getByText("종료 날짜")).toBeInTheDocument();
    expect(screen.queryByText("읽은 날짜")).not.toBeInTheDocument();
  });

  it("하루로 되돌리면 종료일을 보내지 않는다", () => {
    render(<ReceiptForm categories={categories} />);
    pick("책");
    pick("기간");
    pick("하루");
    fill();
    fillAuthor();
    publish();

    expect(submitted().endedAt).toBeUndefined();
  });

  it("기간을 켜면 종료일을 함께 보낸다", () => {
    render(<ReceiptForm categories={categories} />);
    pick("책");
    pick("기간");
    fill();
    fillAuthor();
    publish();

    const body = submitted();
    expect(body.endedAt).toBe(body.viewedAt);
  });

  /**
   * 책에 기간을 넣고 영화로 바꾸면 칸은 사라지지만 폼에는 값이 남는다.
   * 그대로 보내면 영화에 기간이 붙으므로 전송에서 걸러낸다.
   */
  it("기간을 안 쓰는 카테고리로 바꾸면 종료일을 보내지 않는다", () => {
    render(<ReceiptForm categories={categories} />);
    pick("책");
    pick("기간");
    pick("영화");
    fill();
    publish();

    expect(submitted().endedAt).toBeUndefined();
  });
});

describe("책 저자", () => {

  it("책을 고르면 저자 칸이 생긴다", () => {
    render(<ReceiptForm categories={categories} />);
    expect(screen.queryByLabelText("저자")).not.toBeInTheDocument();

    pick("책");
    expect(screen.getByLabelText("저자")).toBeInTheDocument();
  });

  it("에러 응답: 저자를 비우면 발행하지 않는다", () => {
    render(<ReceiptForm categories={categories} />);
    pick("책");
    fill();
    publish();

    expect(mutate).not.toHaveBeenCalled();
    expect(screen.getByText("저자를 입력해주세요")).toBeInTheDocument();
  });

  it("저자를 채우면 공백을 떼고 보낸다", () => {
    render(<ReceiptForm categories={categories} />);
    pick("책");
    fireEvent.change(screen.getByLabelText("저자"), {
      target: { value: "  한강  " },
    });
    fill();
    publish();

    expect(submitted().author).toBe("한강");
  });

  it("책이 아니면 저자를 보내지 않는다", () => {
    render(<ReceiptForm categories={categories} />);
    fill();
    publish();

    expect(submitted().author).toBeUndefined();
  });

  /**
   * 적어둔 값은 화면에 남기고 전송에서 걸러낸다.
   * 카테고리를 잘못 눌렀다가 돌아와도 다시 쓰지 않아도 된다.
   */
  it("저자를 쓰지 않는 카테고리로 바꾸면 보내지 않는다", () => {
    render(<ReceiptForm categories={categories} />);
    pick("책");
    fireEvent.change(screen.getByLabelText("저자"), {
      target: { value: "한강" },
    });
    pick("영화");
    fill();
    publish();

    expect(submitted().author).toBeUndefined();
  });

  it("책으로 돌아오면 적어둔 저자가 남아 있다", () => {
    render(<ReceiptForm categories={categories} />);
    pick("책");
    fireEvent.change(screen.getByLabelText("저자"), {
      target: { value: "한강" },
    });
    pick("영화");
    pick("책");

    expect(screen.getByLabelText("저자")).toHaveValue("한강");
  });
});

describe("카페 메뉴 품목", () => {
  const addItem = () =>
    fireEvent.click(screen.getByRole("button", { name: "+ 품목 추가" }));

  it("카페를 고르면 품목을 더할 수 있다", () => {
    render(<ReceiptForm categories={categories} />);
    expect(
      screen.queryByRole("button", { name: "+ 품목 추가" }),
    ).not.toBeInTheDocument();

    pick("카페");
    expect(
      screen.getByRole("button", { name: "+ 품목 추가" }),
    ).toBeInTheDocument();
  });

  it("품목을 더해 이름과 수량을 보낸다", () => {
    render(<ReceiptForm categories={categories} />);
    pick("카페");
    addItem();

    fireEvent.change(screen.getByLabelText("품목 1 이름"), {
      target: { value: "  아메리카노  " },
    });
    fireEvent.change(screen.getByLabelText("품목 1 수량"), {
      target: { value: "2" },
    });
    fill();
    publish();

    expect(submitted().menuItems).toEqual([
      { name: "아메리카노", quantity: 2 },
    ]);
  });

  // 줄을 추가해놓고 안 채우는 것이 정상적인 사용 흐름이다
  it("빈 데이터: 채우지 않은 줄은 버린다", () => {
    render(<ReceiptForm categories={categories} />);
    pick("카페");
    addItem();
    addItem();

    fireEvent.change(screen.getByLabelText("품목 2 이름"), {
      target: { value: "소금빵" },
    });
    fill();
    publish();

    expect(submitted().menuItems).toEqual([{ name: "소금빵", quantity: 1 }]);
  });

  it("품목 줄을 지울 수 있다", () => {
    render(<ReceiptForm categories={categories} />);
    pick("카페");
    addItem();
    expect(screen.getByLabelText("품목 1 이름")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "품목 1 지우기" }));
    expect(screen.queryByLabelText("품목 1 이름")).not.toBeInTheDocument();
  });

  it("수량은 1~99 로 끌어당긴다", () => {
    render(<ReceiptForm categories={categories} />);
    pick("카페");
    addItem();

    const qty = screen.getByLabelText("품목 1 수량");
    fireEvent.change(qty, { target: { value: "0" } });
    expect(qty).toHaveValue(1);

    fireEvent.change(qty, { target: { value: "150" } });
    expect(qty).toHaveValue(99);
  });

  it("카페가 아니면 품목을 보내지 않는다 (화면에는 남는다)", () => {
    render(<ReceiptForm categories={categories} />);
    pick("카페");
    addItem();
    fireEvent.change(screen.getByLabelText("품목 1 이름"), {
      target: { value: "라떼" },
    });
    pick("영화");
    fill();
    publish();

    expect(submitted().menuItems).toBeUndefined();
  });
});

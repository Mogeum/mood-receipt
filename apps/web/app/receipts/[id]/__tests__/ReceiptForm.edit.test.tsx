import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Category, Receipt } from "@mood-receipt/types";
import type { ReceiptUpdateBody } from "../_model";

const updateMutate = vi.fn();
const createMutate = vi.fn();

vi.mock("../../new/_hooks", () => ({
  useCreateReceipt: () => ({ mutate: createMutate, isPending: false }),
}));
vi.mock("../_hooks", () => ({
  useUpdateReceipt: () => ({ mutate: updateMutate, isPending: false }),
}));

const ReceiptForm = (await import("../../new/_components/ReceiptForm")).default;

const categories: Category[] = [
  { id: 2, slug: "movie", name: "영화", order: 1 },
  { id: 4, slug: "book", name: "책", order: 3 },
];

const receipt: Receipt = {
  id: 7,
  title: "듄 파트2",
  viewedAt: "2026-11-30",
  place: "CGV 용산",
  rating: 4.5,
  review: "모래가 좋았다",
  imageUrl: null,
  isPublic: true,
  createdAt: "2026-11-30T12:00:00.000Z",
  category: { id: 2, slug: "movie", name: "영화", order: 1 },
};

const edit = (over: Partial<Receipt> = {}) =>
  render(
    <ReceiptForm
      categories={categories}
      mode="edit"
      receipt={{ ...receipt, ...over }}
    />,
  );

const save = () =>
  fireEvent.click(screen.getByRole("button", { name: "저장하기" }));

const sent = (): ReceiptUpdateBody => {
  expect(updateMutate).toHaveBeenCalledTimes(1);
  return updateMutate.mock.calls[0][0] as ReceiptUpdateBody;
};

beforeEach(() => {
  updateMutate.mockClear();
  createMutate.mockClear();
});

describe("수정 모드", () => {
  it("기존 값을 채워 보여준다", () => {
    edit();

    expect(screen.getByLabelText("제목")).toHaveValue("듄 파트2");
    expect(screen.getByLabelText("장소")).toHaveValue("CGV 용산");
    expect(screen.getByLabelText("감상")).toHaveValue("모래가 좋았다");
  });

  it("공개 여부도 기존 값을 따른다", () => {
    edit({ isPublic: true });
    expect(screen.getByRole("checkbox")).toBeChecked();

    screen.getByRole("checkbox"); // 재렌더 없이 확인
  });

  it("비공개 영수증은 꺼진 상태로 연다", () => {
    edit({ isPublic: false });
    expect(screen.getByRole("checkbox")).not.toBeChecked();
  });

  it("버튼 문구가 저장하기다", () => {
    edit();
    expect(
      screen.getByRole("button", { name: "저장하기" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "발행하기" })).toBeNull();
  });

  it("저장하면 수정 훅을 부른다 (생성 훅이 아니다)", () => {
    edit();
    save();

    expect(updateMutate).toHaveBeenCalledTimes(1);
    expect(createMutate).not.toHaveBeenCalled();
  });

  it("고친 값을 보낸다", () => {
    edit();
    fireEvent.change(screen.getByLabelText("제목"), {
      target: { value: "듄 파트3" },
    });
    save();

    expect(sent().title).toBe("듄 파트3");
  });

  it("안 고친 값도 함께 보낸다 (폼 전체를 보낸다)", () => {
    edit();
    fireEvent.change(screen.getByLabelText("제목"), {
      target: { value: "바뀐 제목" },
    });
    save();

    const body = sent();
    expect(body.review).toBe("모래가 좋았다");
    expect(body.rating).toBe(4.5);
    expect(body.categoryId).toBe(2);
    expect(body.isPublic).toBe(true);
  });

  it("감상일을 그대로 보낸다", () => {
    edit({ viewedAt: "2026-01-01" });
    save();

    expect(sent().viewedAt).toBe("2026-01-01");
  });

  // new Date("2026-01-01") 은 UTC 자정이다. 한국(UTC+9)에서는 같은 날이라
  // 티가 안 나지만 음수 오프셋에서는 전날이 된다
  it("음수 오프셋 지역에서도 날짜가 밀리지 않는다", () => {
    const tz = process.env.TZ;
    process.env.TZ = "America/New_York";
    try {
      edit({ viewedAt: "2026-01-01" });
      save();
      expect(sent().viewedAt).toBe("2026-01-01");
    } finally {
      process.env.TZ = tz;
    }
  });

  describe("빈 데이터", () => {
    it("장소가 없는 영수증도 연다", () => {
      edit({ place: null });
      expect(screen.getByLabelText("장소")).toHaveValue("");
    });

    it("장소를 비우면 보내지 않는다", () => {
      edit();
      fireEvent.change(screen.getByLabelText("장소"), {
        target: { value: "" },
      });
      save();

      expect(sent().place).toBeUndefined();
    });

    it("제목을 비우면 보내지 않고 막는다", () => {
      edit();
      fireEvent.change(screen.getByLabelText("제목"), {
        target: { value: "" },
      });
      save();

      expect(updateMutate).not.toHaveBeenCalled();
      expect(screen.getByText("제목을 입력해주세요")).toBeInTheDocument();
    });
  });
});

describe("작성 모드는 그대로다", () => {
  it("mode 를 주지 않으면 작성이다", () => {
    render(<ReceiptForm categories={categories} />);

    expect(
      screen.getByRole("button", { name: "발행하기" }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("제목")).toHaveValue("");
  });

  it("작성 모드는 생성 훅을 부른다", () => {
    render(<ReceiptForm categories={categories} />);
    fireEvent.change(screen.getByLabelText("제목"), {
      target: { value: "새 영수증" },
    });
    fireEvent.change(screen.getByLabelText("감상"), {
      target: { value: "좋았다" },
    });
    fireEvent.click(screen.getByRole("button", { name: "발행하기" }));

    expect(createMutate).toHaveBeenCalledTimes(1);
    expect(updateMutate).not.toHaveBeenCalled();
  });
});

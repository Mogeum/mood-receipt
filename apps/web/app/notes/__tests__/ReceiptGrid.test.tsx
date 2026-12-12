import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { Receipt } from "@mood-receipt/types";
import ReceiptGrid from "../_components/ReceiptGrid";

const receipt = (over: Partial<Receipt> = {}): Receipt => ({
  id: 1,
  title: "듄 파트2",
  viewedAt: "2026-11-30",
  endedAt: null,
  author: "",
  menuItems: [],
  place: "CGV 용산",
  rating: 4.5,
  review: "모래가 좋았다",
  imageUrl: null,
  isPublic: true,
  createdAt: "2026-11-30T12:00:00.000Z",
  category: { id: 2, slug: "movie", name: "영화", order: 1 },
  ...over,
});

describe("ReceiptGrid", () => {
  it("받은 영수증을 모두 그린다", () => {
    render(
      <ReceiptGrid
        receipts={[
          receipt({ id: 1, title: "듄 파트2" }),
          receipt({ id: 2, title: "파과" }),
          receipt({ id: 3, title: "레미제라블" }),
        ]}
      />,
    );

    expect(screen.getByText("듄 파트2")).toBeInTheDocument();
    expect(screen.getByText("파과")).toBeInTheDocument();
    expect(screen.getByText("레미제라블")).toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(3);
  });

  it("빈 데이터: 한 장도 없으면 빈 상태를 보여준다", () => {
    render(<ReceiptGrid receipts={[]} />);

    expect(screen.getByText("아직 비어 있어요")).toBeInTheDocument();
    expect(screen.queryByRole("list")).toBeNull();
  });

  it("빈 상태에서 작성 화면으로 갈 수 있다", () => {
    render(<ReceiptGrid receipts={[]} />);

    expect(screen.getByRole("link", { name: "영수증 작성" })).toHaveAttribute(
      "href",
      "/receipts/new",
    );
  });

  it("영수증이 있으면 빈 상태를 띄우지 않는다", () => {
    render(<ReceiptGrid receipts={[receipt()]} />);
    expect(screen.queryByText("아직 비어 있어요")).toBeNull();
  });

  it("카드가 상세 화면으로 이어진다", () => {
    render(<ReceiptGrid receipts={[receipt({ id: 42, title: "듄" })]} />);

    expect(
      screen.getByRole("link", { name: "듄 영수증 열기" }),
    ).toHaveAttribute("href", "/receipts/42");
  });

  it("id 가 같은 영수증이 없어도 한 장만 와도 그린다", () => {
    render(<ReceiptGrid receipts={[receipt({ id: 99, title: "혼자" })]} />);
    expect(screen.getAllByRole("listitem")).toHaveLength(1);
    expect(screen.getByText("혼자")).toBeInTheDocument();
  });
});

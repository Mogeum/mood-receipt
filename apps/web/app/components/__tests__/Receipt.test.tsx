import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { Receipt as ReceiptModel } from "@mood-receipt/types";
import Receipt from "../Receipt";

const receipt = (over: Partial<ReceiptModel> = {}): ReceiptModel => ({
  id: 186,
  title: "네가 있는 곳에 늘 예술이",
  viewedAt: "2026-11-30",
  endedAt: null,
  author: "",
  menuItems: [],
  place: "국립현대미술관",
  rating: 4.5,
  review: "예술은 언제나 사람을 더 다정하게 만든다.",
  imageUrl: null,
  isPublic: true,
  createdAt: "2026-11-30T12:00:00.000Z",
  category: { id: 3, slug: "exhibition", name: "전시", order: 2 },
  ...over,
});

describe("Receipt 영수증 카드", () => {
  it("받은 영수증의 핵심 정보를 모두 렌더한다", () => {
    render(<Receipt receipt={receipt()} />);

    expect(screen.getByText("네가 있는 곳에 늘 예술이")).toBeInTheDocument();
    expect(screen.getByText("국립현대미술관")).toBeInTheDocument();
    expect(screen.getByText("2026.11.30 (월)")).toBeInTheDocument();
    expect(
      screen.getByText(/예술은 언제나 사람을 더 다정하게/),
    ).toBeInTheDocument();
  });

  it("카테고리와 영수증 번호를 머리글에 찍는다", () => {
    render(<Receipt receipt={receipt()} />);

    expect(screen.getByText("EXHIBITION")).toBeInTheDocument();
    expect(screen.getByText("No. 000186")).toBeInTheDocument();
  });

  it("별점을 읽을 수 있는 이름으로 노출한다", () => {
    render(<Receipt receipt={receipt({ rating: 3.5 })} />);
    expect(screen.getByRole("img", { name: "별점 3.5점" })).toBeInTheDocument();
  });

  it("이미지를 넣지 않는다", () => {
    // 목록에서는 이미지를 쓰지 않기로 했다. 외부 URL 로딩도 없어야 한다
    render(<Receipt receipt={receipt()} />);
    expect(screen.queryByRole("img", { name: /.*/ })).not.toBe(null); // 별점은 role=img
    expect(document.querySelector("img")).toBeNull();
  });

  describe("빈 데이터", () => {
    it("장소가 없으면 — 로 메운다", () => {
      render(<Receipt receipt={receipt({ place: null })} />);
      expect(screen.getByText("—")).toBeInTheDocument();
    });

    it("감상이 비면 따옴표만 남기지 않는다", () => {
      render(<Receipt receipt={receipt({ review: "" })} />);
      expect(screen.queryByText(/[“”]/)).toBeNull();
    });

    it("별점 0 도 렌더된다", () => {
      render(<Receipt receipt={receipt({ rating: 0 })} />);
      expect(screen.getByRole("img", { name: "별점 0점" })).toBeInTheDocument();
    });
  });

  describe("비공개", () => {
    it("비공개면 표시가 붙는다", () => {
      render(<Receipt receipt={receipt({ isPublic: false })} />);
      expect(screen.getByText(/비공개/)).toBeInTheDocument();
    });

    it("공개면 표시가 없다", () => {
      render(<Receipt receipt={receipt({ isPublic: true })} />);
      expect(screen.queryByText(/비공개/)).toBeNull();
    });
  });

  it("긴 제목·감상도 잘리지 않고 통째로 들어간다 (자르기는 CSS 가 한다)", () => {
    const title = "제".repeat(200);
    const review = "감".repeat(200);
    render(<Receipt receipt={receipt({ title, review })} />);

    // DOM 에는 전문이 들어가고 -webkit-line-clamp 가 보이는 줄만 남긴다.
    // 감상은 reviewQuote 가 따옴표로 감싸므로 전문 비교가 아니라 포함으로 본다
    expect(screen.getByText(title)).toBeInTheDocument();
    expect(screen.getByText(new RegExp(review))).toBeInTheDocument();
  });
});

describe("카테고리별 커스텀", () => {
  const book = { id: 4, slug: "book", name: "책", order: 3 } as const;
  const cafe = { id: 6, slug: "cafe", name: "카페", order: 5 } as const;

  it("책은 날짜 칸이 '읽은 기간' 이고 기간을 보여준다", () => {
    render(
      <Receipt
        receipt={receipt({
          category: book,
          viewedAt: "2026-11-20",
          endedAt: "2026-12-01",
        })}
      />,
    );

    expect(screen.getByText("읽은 기간")).toBeInTheDocument();
    expect(screen.getByText("2026.11.20 ~ 12.01 (12일)")).toBeInTheDocument();
  });

  it("빈 데이터: 기간이 없는 책은 하루로 그린다", () => {
    render(<Receipt receipt={receipt({ category: book, endedAt: null })} />);

    expect(screen.getByText("읽은 기간")).toBeInTheDocument();
    expect(screen.getByText("2026.11.30 (월)")).toBeInTheDocument();
  });

  it("카페는 날짜 칸이 '방문일' 이다", () => {
    render(<Receipt receipt={receipt({ category: cafe })} />);

    expect(screen.getByText("방문일")).toBeInTheDocument();
  });

  it("카페 품목을 줄마다 수량과 함께 보여준다", () => {
    render(
      <Receipt
        receipt={receipt({
          category: cafe,
          menuItems: [
            { id: 1, name: "아메리카노", quantity: 2 },
            { id: 2, name: "소금빵", quantity: 1 },
          ],
        })}
      />,
    );

    expect(screen.getByText("아메리카노")).toBeInTheDocument();
    expect(screen.getByText("× 2")).toBeInTheDocument();
    expect(screen.getByText("소금빵")).toBeInTheDocument();
    expect(screen.getByText("× 1")).toBeInTheDocument();
  });

  /**
   * 품목 줄이 모든 영수증에 생기면 영화·전시가 빈 자리를 들고 있게 된다.
   *
   * "× N 이 없다" 만 보면 빈 목록(ul)과 구분선이 생기는 것을 놓친다 —
   * 목록 요소 자체가 없어야 한다.
   */
  it("빈 데이터: 품목이 없으면 그 영역 자체가 없다", () => {
    const { container } = render(
      <Receipt receipt={receipt({ category: cafe, menuItems: [] })} />,
    );

    expect(screen.queryByText(/^× /)).not.toBeInTheDocument();
    expect(container.querySelector("ul")).toBeNull();
  });

  it("책은 저자를 보여준다", () => {
    render(
      <Receipt receipt={receipt({ category: book, author: "한강" })} />,
    );

    expect(screen.getByText("저자")).toBeInTheDocument();
    expect(screen.getByText("한강")).toBeInTheDocument();
  });

  // 영화에 빈 저자 칸이 생기면 줄이 비어 보인다
  it("빈 데이터: 저자가 없으면 저자 칸이 없다", () => {
    render(<Receipt receipt={receipt({ author: "" })} />);

    expect(screen.queryByText("저자")).not.toBeInTheDocument();
  });

  it("영화·전시·공연은 '관람일' 을 쓴다", () => {
    for (const slug of ["movie", "exhibition", "performance"] as const) {
      const { unmount } = render(
        <Receipt
          receipt={receipt({
            category: { id: 2, slug, name: "x", order: 1 },
          })}
        />,
      );
      expect(screen.getByText("관람일")).toBeInTheDocument();
      unmount();
    }
  });

  it("카테고리마다 테이프 색이 다르다", () => {
    const colors = new Set<string>();
    for (const slug of [
      "movie",
      "exhibition",
      "book",
      "performance",
      "cafe",
    ] as const) {
      const { container, unmount } = render(
        <Receipt
          receipt={receipt({ category: { id: 1, slug, name: "x", order: 1 } })}
        />,
      );
      const tape = container.querySelector<HTMLElement>("[style*='rgba']");
      if (tape) colors.add(tape.style.background);
      unmount();
    }

    // 5개가 모두 달라야 목록에서 구분된다
    expect(colors.size).toBe(5);
  });
});

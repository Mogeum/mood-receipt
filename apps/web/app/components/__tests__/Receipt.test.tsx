import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import Receipt from "../Receipt";

/**
 * 현재 Receipt 는 데이터가 컴포넌트 안에 하드코딩되어 있다.
 * API 연동(기능 02) 때 props 를 받는 구조로 바꾸면 이 테스트도 함께 수정한다.
 */
describe("Receipt 영수증 카드", () => {
  it("영수증의 핵심 정보를 모두 렌더한다", () => {
    render(<Receipt />);

    expect(screen.getByText("네가 있는 곳에 늘 예술이")).toBeInTheDocument();
    expect(screen.getByText("국립현대미술관")).toBeInTheDocument();
    expect(screen.getByText("2025.09.21")).toBeInTheDocument();
    expect(screen.getByText(/예술은 언제나 사람을 더 다정하게/)).toBeInTheDocument();
  });

  it("바코드 번호에 오타 문자가 섞이지 않는다", () => {
    // 과거 `{receiptData.barcode}ㅠ` 로 한글 자모가 하드코딩된 버그가 있었다.
    // docs/troubleshooting.md 참고
    render(<Receipt />);
    const barcode = screen.getByText(/MOOD-RECEIPT · 000186/);
    expect(barcode.textContent).toBe("MOOD-RECEIPT · 000186");
  });

  it("이미지에 대체 텍스트가 있다", () => {
    render(<Receipt />);
    expect(screen.getByRole("img")).toHaveAttribute("alt");
  });
});

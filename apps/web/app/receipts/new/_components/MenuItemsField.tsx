import {
  MAX_MENU_ITEMS,
  MAX_MENU_NAME,
  MAX_MENU_QUANTITY,
  type MenuItemInput,
} from "@mood-receipt/types";

/**
 * 카페 메뉴 품목 입력.
 *
 * 실제 영수증처럼 줄마다 하나씩 적는다. 줄을 더하고 지울 수 있고,
 * 빈 줄은 발행할 때 버린다 — 줄을 추가해놓고 안 채우는 것이 정상적인
 * 사용 흐름이라 막지 않는다.
 *
 * 가격은 두지 않는다. 문화 기록이지 가계부가 아니다.
 */
const MenuItemsField = ({
  items,
  onChange,
  readOnly = false,
}: {
  items: MenuItemInput[];
  onChange: (next: MenuItemInput[]) => void;
  readOnly?: boolean;
}) => {
  const patch = (index: number, change: Partial<MenuItemInput>) =>
    onChange(items.map((it, i) => (i === index ? { ...it, ...change } : it)));

  // 읽기 모드에서는 채워진 줄만 보여준다. 누를 수 없는 입력칸을 두지 않는다
  if (readOnly) {
    const filled = items.filter((item) => item.name.trim());
    if (filled.length === 0) {
      return <span className="pt-[0.25em] text-[#888]">—</span>;
    }
    return (
      <ul className="flex w-full flex-col gap-[0.1em]">
        {filled.map((item, i) => (
          <li key={i} className="flex justify-between gap-[0.6em]">
            <span className="min-w-0 truncate">{item.name}</span>
            <span className="shrink-0 text-[#555]">× {item.quantity}</span>
          </li>
        ))}
      </ul>
    );
  }

  return (
    <div className="w-full">
      <ul className="flex flex-col gap-[0.25em]">
        {items.map((item, i) => (
          <li key={i} className="flex items-center gap-[0.4em]">
            <input
              aria-label={`품목 ${i + 1} 이름`}
              value={item.name}
              maxLength={MAX_MENU_NAME}
              placeholder="품목"
              onChange={(e) => patch(i, { name: e.target.value })}
              className="min-w-0 flex-1 border-b border-dotted border-[#c3bcb0] bg-transparent text-right focus:border-[#111] focus:outline-none"
            />
            <input
              aria-label={`품목 ${i + 1} 수량`}
              type="number"
              inputMode="numeric"
              min={1}
              max={MAX_MENU_QUANTITY}
              value={item.quantity}
              onChange={(e) =>
                // 범위를 벗어난 값은 바로 끌어당긴다 — 발행할 때 막으면 늦다
                patch(i, {
                  quantity: Math.max(
                    1,
                    Math.min(MAX_MENU_QUANTITY, Number(e.target.value) || 1),
                  ),
                })
              }
              className="w-[2.8em] border-b border-dotted border-[#c3bcb0] bg-transparent text-center focus:border-[#111] focus:outline-none"
            />
            <button
              type="button"
              aria-label={`품목 ${i + 1} 지우기`}
              onClick={() => onChange(items.filter((_, at) => at !== i))}
              className="px-[0.15em] text-[1.1em] leading-none text-[#b0a899] transition-colors hover:text-[#b4504a]"
            >
              ×
            </button>
          </li>
        ))}
      </ul>

      <button
        type="button"
        disabled={items.length >= MAX_MENU_ITEMS}
        onClick={() => onChange([...items, { name: "", quantity: 1 }])}
        className="mt-[0.3em] w-full border border-dashed border-[#c3bcb0] p-[0.45em] text-[0.9em] text-[#8d8577] transition-colors hover:border-[#111] hover:text-[#111] disabled:opacity-40 disabled:hover:border-[#c3bcb0] disabled:hover:text-[#8d8577]"
      >
        {items.length >= MAX_MENU_ITEMS
          ? `품목은 ${MAX_MENU_ITEMS}개까지`
          : "+ 품목 추가"}
      </button>
    </div>
  );
};

export default MenuItemsField;

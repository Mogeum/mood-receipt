/**
 * 하루 / 기간 토글.
 *
 * 책처럼 여러 날에 걸칠 수 있는 기록에서 날짜를 하나 받을지 둘 받을지 고른다.
 * 공개 토글과 달리 두 선택지에 이름을 붙인다 — 어느 쪽이 켜진 상태인지가
 * 스위치 모양만으로는 드러나지 않는다.
 */
const PeriodToggle = ({
  ranged,
  onChange,
  readOnly = false,
}: {
  /** true 면 기간(시작·종료), false 면 하루 */
  ranged: boolean;
  onChange: (ranged: boolean) => void;
  readOnly?: boolean;
}) => {
  // 읽기 모드에서는 고른 쪽만 글자로 보여준다. 누를 수 없는 버튼을 두지 않는다
  if (readOnly) {
    return <span className="text-[#333]">{ranged ? "기간" : "하루"}</span>;
  }

  return (
    <span
      role="group"
      aria-label="하루 또는 기간"
      className="flex overflow-hidden border border-[#bbb]"
    >
      {[
        { label: "하루", value: false },
        { label: "기간", value: true },
      ].map(({ label, value }) => {
        const on = ranged === value;
        return (
          <button
            key={label}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(value)}
            className={`px-[0.8em] py-[0.25em] font-mono text-[0.9em] transition-colors ${
              on ? "bg-[#111] text-[#f2ede4]" : "text-[#777] hover:text-[#111]"
            }`}
          >
            {label}
          </button>
        );
      })}
    </span>
  );
};

export default PeriodToggle;

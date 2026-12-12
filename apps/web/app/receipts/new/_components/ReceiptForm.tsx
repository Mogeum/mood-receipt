"use client";

import { useState } from "react";
import {
  MAX_AUTHOR,
  type Category,
  type Receipt,
  usesAuthor,
  usesMenu,
  usesPeriod,
} from "@mood-receipt/types";
import { TAPE } from "@/app/components/Receipt";
import { dateLabel } from "@/app/notes/_model";
import { useDeleteReceipt, useUpdateReceipt } from "../../[id]/_hooks";
import DeleteDialog from "../../[id]/_components/DeleteDialog";
import { useCreateReceipt } from "../_hooks";
import {
  MAX_PLACE,
  MAX_REVIEW,
  MAX_TITLE,
  categoryLabel,
  startOfToday,
  toYmd,
  validate,
  type FormState,
} from "../_model";
import AutoGrowTextarea from "./AutoGrowTextarea";
import DatePicker from "./DatePicker";
import MenuItemsField from "./MenuItemsField";
import PeriodToggle from "./PeriodToggle";
import Snackbar, { type SnackMessage } from "./Snackbar";
import StarRating from "./StarRating";

/**
 * 영수증 안의 치수는 모두 em 이다.
 * 바깥 컨테이너의 font-size 하나만 바꾸면 종이와 글자가 함께 커진다.
 * px 로 두면 넓은 화면에서 종이만 커지고 글씨는 그대로라 비율이 깨진다.
 */
/**
 * YYYY-MM-DD → 로컬 Date.
 *
 * new Date("2026-01-01") 은 UTC 자정으로 읽힌다. UTC+9 인 한국에서는
 * 같은 날 09:00 이라 티가 안 나지만, 음수 오프셋(미국 등)에서는
 * 전날이 된다. 숫자를 쪼개 로컬로 만들면 어느 지역에서나 같은 날이다.
 */
const fromYmd = (ymd: string): Date => {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(y, m - 1, d);
};

const initialForm = (
  categories: Category[],
  receipt: Receipt | undefined,
): FormState =>
  receipt
    ? {
        categoryId: receipt.category.id,
        title: receipt.title,
        viewedAt: fromYmd(receipt.viewedAt),
        endedAt: receipt.endedAt ? fromYmd(receipt.endedAt) : null,
        place: receipt.place ?? "",
        author: receipt.author,
        menuItems: receipt.menuItems.map((i) => ({
          name: i.name,
          quantity: i.quantity,
        })),
        rating: receipt.rating,
        review: receipt.review,
        isPublic: receipt.isPublic,
      }
    : {
        categoryId: categories[0]?.id ?? null,
        title: "",
        viewedAt: startOfToday(),
        endedAt: null,
        place: "",
        author: "",
        menuItems: [],
        rating: 5,
        review: "",
        isPublic: false,
      };

interface Props {
  categories: Category[];
  /** 수정 모드. 없으면 작성 */
  mode?: "create" | "edit";
  /** 수정 모드에서 고칠 영수증 */
  receipt?: Receipt;
}

const ReceiptForm = ({ categories, mode = "create", receipt }: Props) => {
  const isEdit = mode === "edit";
  // 상세는 읽기로 연다. 보려고 들어왔는데 입력창이 열려 있으면 실수로 고친다
  const [editing, setEditing] = useState(!isEdit);
  const readOnly = !editing;
  const [form, setForm] = useState<FormState>(() =>
    initialForm(categories, receipt),
  );
  const [snack, setSnack] = useState<SnackMessage | null>(null);

  const notify = (text: string, isError: boolean) =>
    setSnack({ text, isError, key: Date.now() });

  // 훅은 조건부로 부를 수 없어 둘 다 만들고 고른다.
  // 쓰지 않는 쪽은 mutate 를 호출하지 않으므로 요청이 나가지 않는다
  const create = useCreateReceipt(
    (message) => notify(message, true),
    // 발행하면 폼을 비운다. 목록으로 가도 이 컴포넌트는 살아 있어서
    // 다시 작성으로 들어오면 이전 값이 그대로 보인다
    () => setForm(initialForm(categories, undefined)),
  );
  const update = useUpdateReceipt(
    receipt?.id ?? 0,
    (message) => notify(message, true),
    () => {
      setEditing(false);
      notify("저장했습니다", false);
    },
  );
  const mutation = isEdit ? update : create;

  const [confirming, setConfirming] = useState(false);
  const remove = useDeleteReceipt(receipt?.id ?? 0, (message) => {
    setConfirming(false);
    notify(message, true);
  });

  const selected = categories.find((c) => c.id === form.categoryId);
  // 목록 카드와 같은 색을 쓴다. 카테고리를 바꾸면 테이프도 따라 바뀐다
  // 카테고리를 아직 못 고른 사이에도 테이프는 붙어 있어야 한다
  const tape = selected ? TAPE[selected.slug] : TAPE.exhibition;
  /** 카테고리 전용 칸을 쓰는지. selected 를 좁혀 JSX 에서 그대로 쓴다 */
  const isPeriod = selected !== undefined && usesPeriod(selected.slug);
  const isAuthor = selected !== undefined && usesAuthor(selected.slug);
  const isCafe = selected !== undefined && usesMenu(selected.slug);
  const patch = (next: Partial<FormState>) =>
    setForm((prev) => ({ ...prev, ...next }));

  /** 고치던 값을 버리고 읽기로 돌아간다 */
  const cancel = () => {
    setForm(initialForm(categories, receipt));
    setEditing(false);
  };

  const submit = () => {
    const error = validate(form, selected?.slug);
    if (error) {
      notify(error, true);
      return;
    }
    if (form.categoryId === null) return;

    mutation.mutate({
      categoryId: form.categoryId,
      title: form.title.trim(),
      viewedAt: toYmd(form.viewedAt),
      // 수정에서는 빈 문자열이 "지운다" 는 뜻이다. 작성에서는 아예 안 보낸다
      // 기간을 쓰지 않는 카테고리면 보내지 않는다 — 폼에 값이 남아 있어도
      // 영화에 기간이 붙으면 안 된다. 수정에서는 빈 문자열이 "지운다" 는 뜻이다
      endedAt:
        isPeriod && form.endedAt
          ? toYmd(form.endedAt)
          : isEdit
            ? ""
            : undefined,
      place: form.place.trim() || undefined,
      // 저자를 쓰지 않는 카테고리면 보내지 않는다 — 서버가 빈 문자열로 채운다
      author: isAuthor ? form.author.trim() : undefined,
      // 빈 줄은 버린다. 줄을 추가해놓고 안 채우는 것이 정상적인 사용 흐름이다
      menuItems: isCafe
        ? form.menuItems
            .filter((item) => item.name.trim())
            .map((item) => ({ name: item.name.trim(), quantity: item.quantity }))
        : undefined,
      rating: form.rating,
      review: form.review.trim(),
      isPublic: form.isPublic,
    });
  };

  return (
    <>
      {/* 기준 글자 크기: 모바일 16px → 데스크탑 21px. 폭은 20em 으로 함께 늘어난다 */}
      <section
        aria-label={isEdit ? "영수증 수정" : "영수증 작성"}
        className="relative w-full max-w-[21em] bg-[#f2ede4] px-[1.25em] pb-[1.6em] pt-[1.4em] font-mono text-[16px] shadow-[1px_2px_12px_rgba(0,0,0,0.18)]"
      >
        <div
          className="absolute -top-[0.7em] left-1/2 z-[5] h-[1.5em] w-[4.5em] -translate-x-1/2 -rotate-[1.5deg] border border-black/10"
          style={{ background: tape }}
          aria-hidden
        />

        <div className="mb-[0.9em] flex justify-between border-b border-[#333] pb-[0.5em] text-[0.5em] uppercase tracking-[0.18em] text-[#555]">
          <span>MOOD RECEIPT</span>
          <span>{selected ? categoryLabel(selected.slug) : ""}</span>
        </div>

        <div className="mb-[0.9em] text-center">
          <b className="block text-[0.88em] tracking-[0.12em]">MOOD RECEIPT</b>
          <span className="text-[0.5em] tracking-[0.1em] text-[#666]">
            문화 영수증
          </span>
        </div>

        <div className="mb-[0.75em] flex justify-center gap-[0.3em]">
          {categories.map((category) => {
            const on = category.id === form.categoryId;
            return (
              <button
                key={category.id}
                type="button"
                aria-pressed={on}
                disabled={readOnly}
                onClick={() =>
                  // 기간을 안 쓰는 카테고리로 바꾸면 종료일을 버린다.
                  // 칸은 사라지는데 값이 남아 영화에 기간이 붙는 일을 막는다
                  /*
                    전용 칸의 값은 지우지 않는다.
                    카테고리를 잘못 눌렀다가 돌아와도 적어둔 것이 남아
                    다시 쓰지 않아도 된다 — 전송할 때 쓰지 않는 카테고리의
                    값은 어차피 걸러낸다(아래 mutate 참고).
                  */
                  patch({ categoryId: category.id })
                }
                className={`border px-[0.9em] py-[0.5em] font-mono text-[0.56em] uppercase tracking-[0.08em] ${
                  on
                    ? "border-[#111] bg-[#111] text-[#f2ede4]"
                    : "border-[#bbb] text-[#777]"
                } ${readOnly && !on ? "opacity-50" : ""}`}
              >
                {category.name}
              </button>
            );
          })}
        </div>

        <div className="my-[0.75em] border-t-2 border-[#222]" />

        <AutoGrowTextarea
          aria-label="제목"
          readOnly={readOnly}
          value={form.title}
          onChange={(title) => patch({ title })}
          maxLength={MAX_TITLE}
          placeholder="제목을 입력하세요"
          className="break-words px-[0.4em] py-[0.3em] text-center text-[0.94em] font-bold leading-[1.45] transition-colors focus:bg-[#f4f0e7]"
        />

        <div className="my-[0.75em] border-t border-dashed border-[#888]" />

        {/*
          기간을 쓰는 카테고리(책)는 하루/기간을 토글로 고른다.
          하루면 날짜 하나, 기간이면 시작·종료 둘을 받는다 —
          칸 이름이 "읽은 기간" 인데 값이 하루치인 상태를 만들지 않는다.
        */}
        {isPeriod ? (
          <>
            <div className="flex items-center justify-between gap-[0.6em] py-[0.3em] text-[0.69em] text-[#333]">
              <span className="w-[4.2em] shrink-0 text-[#555]">
                {dateLabel(selected.slug)}
              </span>
              <PeriodToggle
                readOnly={readOnly}
                ranged={form.endedAt !== null}
                onChange={(ranged) =>
                  patch({ endedAt: ranged ? form.viewedAt : null })
                }
              />
            </div>

            <div className="flex items-start justify-between gap-[0.6em] py-[0.3em] text-[0.69em] text-[#333]">
              <span className="w-[4.2em] shrink-0 pt-[0.25em] text-[#555]">
                {form.endedAt ? "시작 날짜" : "읽은 날짜"}
              </span>
              <DatePicker
                readOnly={readOnly}
                value={form.viewedAt}
                onChange={(viewedAt) => patch({ viewedAt })}
              />
            </div>

            {form.endedAt && (
              <div className="flex items-start justify-between gap-[0.6em] py-[0.3em] text-[0.69em] text-[#333]">
                <span className="w-[4.2em] shrink-0 pt-[0.25em] text-[#555]">
                  종료 날짜
                </span>
                <DatePicker
                  readOnly={readOnly}
                  value={form.endedAt}
                  onChange={(endedAt) => patch({ endedAt })}
                />
              </div>
            )}
          </>
        ) : (
          <div className="flex items-start justify-between gap-[0.6em] py-[0.3em] text-[0.69em] text-[#333]">
            <span className="w-[4.2em] shrink-0 pt-[0.25em] text-[#555]">
              {selected ? dateLabel(selected.slug) : "관람일"}
            </span>
            <DatePicker
              readOnly={readOnly}
              value={form.viewedAt}
              onChange={(viewedAt) => patch({ viewedAt })}
            />
          </div>
        )}

        {/* 저자는 책에만 있고 비워둘 수 없다 */}
        {isAuthor && (
          <div className="flex items-start justify-between gap-[0.6em] py-[0.3em] text-[0.69em] text-[#333]">
            <span className="w-[4.2em] shrink-0 pt-[0.25em] text-[#555]">
              저자
            </span>
            <AutoGrowTextarea
              aria-label="저자"
              readOnly={readOnly}
              value={form.author}
              onChange={(author) => patch({ author })}
              maxLength={MAX_AUTHOR}
              placeholder="필수"
              // 비어 있으면 테두리로 알려준다. 발행할 때 메시지도 뜬다
              className={`border-b border-dotted text-right leading-relaxed focus:border-[#111] ${
                form.author.trim() ? "border-[#c3bcb0]" : "border-[#b4504a]"
              }`}
            />
          </div>
        )}

        <div className="flex items-start justify-between gap-[0.6em] py-[0.3em] text-[0.69em] text-[#333]">
          <span className="w-[4.2em] shrink-0 pt-[0.25em] text-[#555]">
            장소
          </span>
          <AutoGrowTextarea
            aria-label="장소"
            readOnly={readOnly}
            value={form.place}
            onChange={(place) => patch({ place })}
            maxLength={MAX_PLACE}
            placeholder="(선택)"
            className="border-b border-dotted border-[#c3bcb0] text-right leading-relaxed focus:border-[#111]"
          />
        </div>

        <div className="flex items-start justify-between gap-[0.6em] py-[0.3em] text-[0.69em] text-[#333]">
          <span className="w-[4.2em] shrink-0 pt-[0.25em] text-[#555]">
            별점
          </span>
          <StarRating
            readOnly={readOnly}
            value={form.rating}
            onChange={(rating) => patch({ rating })}
          />
        </div>

        {/* 카페 품목. 영수증처럼 줄마다 하나씩 */}
        {isCafe && (
          <div className="flex items-start justify-between gap-[0.6em] py-[0.3em] text-[0.69em] text-[#333]">
            <span className="w-[4.2em] shrink-0 pt-[0.25em] text-[#555]">
              메뉴
            </span>
            <MenuItemsField
              readOnly={readOnly}
              items={form.menuItems}
              onChange={(menuItems) => patch({ menuItems })}
            />
          </div>
        )}

        <div className="my-[0.75em] border-t border-dashed border-[#888]" />

        <AutoGrowTextarea
          aria-label="감상"
          readOnly={readOnly}
          value={form.review}
          onChange={(review) => patch({ review })}
          maxLength={MAX_REVIEW}
          allowEnter
          placeholder="한 줄 감상을 남겨보세요"
          className="min-h-[3.7em] break-words text-[0.69em] italic leading-[1.85]"
        />

        <div className="my-[0.75em] border-t border-dashed border-[#888]" />

        {/* 기본은 비공개다. 공개를 켜야 링크로 남에게 보인다 */}
        <label
          className={`flex items-center justify-between gap-[0.6em] py-[0.3em] text-[0.69em] text-[#333] ${
            readOnly ? "cursor-default" : "cursor-pointer"
          }`}
        >
          <span className="text-[#555]">공개</span>
          <span className="flex items-center gap-[0.5em]">
            <span className="text-[0.85em] text-[#777]">
              {form.isPublic ? "링크로 공유 가능" : "나만 보기"}
            </span>
            <input
              type="checkbox"
              disabled={readOnly}
              checked={form.isPublic}
              onChange={(e) => patch({ isPublic: e.target.checked })}
              className="sr-only"
            />
            <span
              aria-hidden
              className={`flex h-[1.3em] w-[2.6em] items-center rounded-full border px-[0.14em] transition-colors ${
                form.isPublic
                  ? "justify-end border-[#111] bg-[#111]"
                  : "justify-start border-[#bbb] bg-transparent"
              }`}
            >
              <span
                className={`block h-[0.95em] w-[0.95em] rounded-full transition-colors ${
                  form.isPublic ? "bg-[#f2ede4]" : "bg-[#bbb]"
                }`}
              />
            </span>
          </span>
        </label>

        <div className="my-[0.75em] border-t-2 border-[#222]" />

        <div
          className="mx-auto mb-[0.3em] mt-[0.9em] h-[1.9em] w-[85%] opacity-85"
          aria-hidden
          style={{
            background:
              "repeating-linear-gradient(90deg,#111 0 1px,transparent 1px 2px,#111 2px 4px,transparent 4px 6px,#111 6px 7px,transparent 7px 10px,#111 10px 12px,transparent 12px 13px,#111 13px 15px,transparent 15px 18px,#111 18px 19px,transparent 19px 21px)",
          }}
        />
        <div className="text-center text-[0.47em] uppercase tracking-[0.2em] text-[#777]">
          MOOD RECEIPT
        </div>

        {readOnly ? (
          <>
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="mt-[1.1em] w-full border border-[#111] p-[0.75em] font-mono text-[0.69em] uppercase tracking-[0.18em] text-[#111] transition-colors hover:bg-[#111] hover:text-[#f2ede4]"
            >
              수정하기
            </button>
            {/* 눈에 덜 띄게 둔다 — 실수로 누르면 되돌릴 수 없다 */}
            <button
              type="button"
              onClick={() => setConfirming(true)}
              className="mt-[0.55em] w-full py-[0.4em] font-mono text-[0.6em] tracking-[0.12em] text-[#a09888] underline underline-offset-[3px] transition-colors hover:text-[#b05a4a]"
            >
              이 영수증 삭제
            </button>
          </>
        ) : (
          <div className="mt-[1.1em] flex gap-[0.5em]">
            {isEdit && (
              <button
                type="button"
                onClick={cancel}
                disabled={mutation.isPending}
                className="border border-[#bbb] px-[1.2em] py-[0.75em] font-mono text-[0.69em] uppercase tracking-[0.18em] text-[#777] disabled:opacity-50"
              >
                취소
              </button>
            )}
            <button
              type="button"
              onClick={submit}
              disabled={mutation.isPending}
              className="flex-1 bg-[#111] p-[0.75em] font-mono text-[0.69em] uppercase tracking-[0.18em] text-[#f2ede4] disabled:bg-[#9a948a]"
            >
              {mutation.isPending
                ? isEdit
                  ? "저장 중…"
                  : "발행 중…"
                : isEdit
                  ? "저장하기"
                  : "발행하기"}
            </button>
          </div>
        )}

        <div
          className="absolute -bottom-[0.5em] left-0 right-0 h-[0.5em] bg-[#f2ede4]"
          aria-hidden
          style={{
            clipPath:
              "polygon(0 0,4% 100%,8% 0,12% 100%,16% 0,20% 100%,24% 0,28% 100%,32% 0,36% 100%,40% 0,44% 100%,48% 0,52% 100%,56% 0,60% 100%,64% 0,68% 100%,72% 0,76% 100%,80% 0,84% 100%,88% 0,92% 100%,96% 0,100% 100%)",
          }}
        />
      </section>

      {confirming && receipt && (
        <DeleteDialog
          title={receipt.title}
          pending={remove.isPending}
          onCancel={() => setConfirming(false)}
          onConfirm={() => remove.mutate()}
        />
      )}

      <Snackbar message={snack} />
    </>
  );
};

export default ReceiptForm;

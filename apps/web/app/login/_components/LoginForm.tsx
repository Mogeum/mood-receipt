"use client";

import { useState } from "react";
import Link from "next/link";
import Snackbar, {
  type SnackMessage,
} from "@/app/receipts/new/_components/Snackbar";
import { useLogin } from "../_hooks";
import { validateLogin, type LoginForm as Form } from "../_model";
import AuthField from "./AuthField";

const LoginForm = () => {
  const [form, setForm] = useState<Form>({ email: "", password: "" });
  const [snack, setSnack] = useState<SnackMessage | null>(null);

  const notify = (text: string) =>
    setSnack({ text, isError: true, key: Date.now() });

  const mutation = useLogin(notify);
  const patch = (next: Partial<Form>) =>
    setForm((prev) => ({ ...prev, ...next }));

  const submit = () => {
    const error = validateLogin(form);
    if (error) {
      notify(error);
      return;
    }
    mutation.mutate(form);
  };

  return (
    <>
      <div className="my-[0.75em] border-t-2 border-[#222]" />

      {/*
        noValidate: type="email" 은 모바일 키보드를 위해 남기고 브라우저
        기본 검증만 끈다. 안 끄면 영어 말풍선이 뜨고 제 검증이 돌 기회가 없다
      */}
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <AuthField
          label="이메일"
          type="email"
          value={form.email}
          onChange={(email) => patch({ email })}
          placeholder="me@example.com"
          autoComplete="email"
          disabled={mutation.isPending}
        />
        <AuthField
          label="비밀번호"
          type="password"
          value={form.password}
          onChange={(password) => patch({ password })}
          placeholder="••••••••"
          autoComplete="current-password"
          disabled={mutation.isPending}
        />

        <button
          type="submit"
          disabled={mutation.isPending}
          className="mt-[1.1em] w-full bg-[#111] p-[0.75em] font-mono text-[0.69em] uppercase tracking-[0.18em] text-[#f2ede4] disabled:bg-[#9a948a]"
        >
          {mutation.isPending ? "들어가는 중…" : "로그인"}
        </button>
      </form>

      <div className="my-[0.9em] flex items-center gap-[0.6em] text-[0.5em] uppercase tracking-[0.14em] text-[#aaa]">
        <span className="flex-1 border-t border-dashed border-[#ccc]" />
        또는
        <span className="flex-1 border-t border-dashed border-[#ccc]" />
      </div>

      {/* fetch 로는 구글 동의 화면에 갈 수 없다. 전체 페이지 이동이 필요 */}
      <a
        href="/auth/google"
        className="block w-full border border-[#111] p-[0.7em] text-center font-mono text-[0.62em] tracking-[0.1em] text-[#111] transition-colors hover:bg-[#111] hover:text-[#f2ede4]"
      >
        구글로 계속하기
      </a>

      <p className="mt-[0.9em] text-center text-[0.6em] text-[#888]">
        처음이신가요?{" "}
        <Link
          href="/signup"
          className="text-[#111] underline underline-offset-[3px]"
        >
          회원가입
        </Link>
      </p>

      <Snackbar message={snack} />
    </>
  );
};

export default LoginForm;

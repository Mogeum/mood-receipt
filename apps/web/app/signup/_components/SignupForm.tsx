"use client";

import { useState } from "react";
import Link from "next/link";
import Snackbar, {
  type SnackMessage,
} from "@/app/receipts/new/_components/Snackbar";
import AuthField from "@/app/login/_components/AuthField";
import { useSignup } from "@/app/login/_hooks";
import {
  MIN_PASSWORD,
  validateSignup,
  type SignupForm as Form,
} from "@/app/login/_model";

const SignupForm = () => {
  const [form, setForm] = useState<Form>({
    name: "",
    email: "",
    password: "",
  });
  const [snack, setSnack] = useState<SnackMessage | null>(null);

  const notify = (text: string) =>
    setSnack({ text, isError: true, key: Date.now() });

  const mutation = useSignup(notify);
  const patch = (next: Partial<Form>) =>
    setForm((prev) => ({ ...prev, ...next }));

  const submit = () => {
    const error = validateSignup(form);
    if (error) {
      notify(error);
      return;
    }
    mutation.mutate(form);
  };

  return (
    <>
      <div className="my-[0.75em] border-t-2 border-[#222]" />

      {/* noValidate: 브라우저 기본 검증(영어)을 끄고 한국어 메시지를 쓴다 */}
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <AuthField
          label="이름"
          value={form.name}
          onChange={(name) => patch({ name })}
          placeholder="모겸"
          autoComplete="name"
          disabled={mutation.isPending}
        />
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
          placeholder={`${MIN_PASSWORD}자 이상`}
          autoComplete="new-password"
          disabled={mutation.isPending}
        />

        <button
          type="submit"
          disabled={mutation.isPending}
          className="mt-[1.1em] w-full bg-[#111] p-[0.75em] font-mono text-[0.69em] uppercase tracking-[0.18em] text-[#f2ede4] disabled:bg-[#9a948a]"
        >
          {mutation.isPending ? "만드는 중…" : "가입하기"}
        </button>
      </form>

      <p className="mt-[0.9em] text-center text-[0.6em] text-[#888]">
        이미 계정이 있나요?{" "}
        <Link
          href="/login"
          className="text-[#111] underline underline-offset-[3px]"
        >
          로그인
        </Link>
      </p>

      <Snackbar message={snack} />
    </>
  );
};

export default SignupForm;

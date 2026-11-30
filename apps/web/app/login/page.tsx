export const instant = false;

export default function LoginPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-10 p-6">
      <div className="text-center">
        <h1 className="text-2xl font-bold tracking-widest">MOOD RECEIPT</h1>
        <p className="mt-2 text-sm text-neutral-500">문화 영수증</p>
      </div>

      {/* fetch 로는 구글 동의 화면에 갈 수 없다. 전체 페이지 이동이 필요 */}
      <a
        href="/auth/google"
        className="rounded border border-neutral-800 px-6 py-3 text-sm transition hover:bg-neutral-100"
      >
        구글로 로그인
      </a>
    </main>
  );
}

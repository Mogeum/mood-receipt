/** form 으로 POST — 쿠키 삭제는 서버만 할 수 있다 */
const LogoutButton = () => {
  return (
    <form action="/auth/logout" method="post">
      <button
        type="submit"
        className="text-xs text-neutral-500 underline transition hover:text-neutral-900"
      >
        로그아웃
      </button>
    </form>
  );
};

export default LogoutButton;

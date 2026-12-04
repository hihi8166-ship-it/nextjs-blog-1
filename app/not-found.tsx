import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-20 text-center">
      <h1 className="text-2xl font-extrabold text-ink">페이지를 찾을 수 없습니다</h1>
      <p className="mt-3 text-ink-soft">주소가 바뀌었거나 삭제된 글일 수 있습니다.</p>
      <Link href="/" className="mt-6 inline-block rounded-sm bg-ink px-5 py-2.5 font-medium text-white hover:bg-clay-dark">
        홈으로 가기
      </Link>
    </main>
  );
}

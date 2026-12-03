import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-20 text-center">
      <h1 className="text-2xl font-extrabold text-stone-900">페이지를 찾을 수 없습니다</h1>
      <p className="mt-3 text-stone-600">주소가 바뀌었거나 삭제된 글일 수 있습니다.</p>
      <Link href="/" className="mt-6 inline-block rounded-lg bg-emerald-700 px-5 py-2.5 font-medium text-white hover:bg-emerald-800">
        홈으로 가기
      </Link>
    </main>
  );
}

import Link from "next/link";
import { CATEGORIES, SITE_NAME, categoryPath } from "@/lib/site";

export default function SiteHeader() {
  return (
    <header className="border-b border-stone-200 bg-white">
      <div className="mx-auto max-w-6xl px-4 py-4">
        <div className="flex items-center justify-between gap-3">
          {/* 사이트명은 h1이 아니다: 각 페이지의 h1은 페이지 고유 제목 하나만 */}
          <Link href="/" className="text-lg font-extrabold tracking-tight text-emerald-800 sm:text-xl">
            {SITE_NAME}
          </Link>
          <Link
            href="/contact"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-emerald-700 px-3.5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-emerald-800 sm:px-4"
          >
            <svg aria-hidden viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
            </svg>
            문의 남기기
          </Link>
        </div>
        <nav aria-label="카테고리" className="-mx-4 mt-3 overflow-x-auto px-4">
          <ul className="flex gap-2 whitespace-nowrap text-sm">
            {CATEGORIES.map((c) => (
              <li key={c.slug}>
                <Link
                  href={categoryPath(c.slug)}
                  className="inline-block rounded-full bg-stone-100 px-3 py-1.5 text-stone-700 hover:bg-emerald-50 hover:text-emerald-800"
                >
                  {c.name}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </header>
  );
}

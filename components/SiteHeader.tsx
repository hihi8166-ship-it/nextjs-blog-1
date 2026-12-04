import Link from "next/link";
import { CATEGORIES, SITE_NAME, categoryPath } from "@/lib/site";

/** 상단: 가운데 명조 사이트명 + 한 줄 소개, 아래에 밑줄형 카테고리 메뉴 */
export default function SiteHeader() {
  return (
    <header className="border-b-2 border-ink">
      <div className="bg-ink text-paper">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3 text-sm sm:text-base">
          <span className="truncate opacity-80">법령 원문으로 확인하는 농막·쉼터·창고·가설건축물·민박 인허가</span>
          <Link href="/contact" className="shrink-0 rounded-sm border-2 border-clay-soft px-4 py-1.5 font-semibold text-clay-soft transition hover:bg-clay-soft hover:text-ink">문의 남기기</Link>

        </div>
      </div>
      <div className="mx-auto max-w-5xl px-4 pt-6 pb-3 text-center">
        {/* 사이트명은 h1이 아니다: 각 페이지의 h1은 페이지 고유 제목 하나만 */}
        <Link href="/" className="font-serif text-2xl font-bold tracking-tight text-ink sm:text-3xl">
          {SITE_NAME}
        </Link>
      </div>
      <nav aria-label="카테고리" className="mx-auto max-w-7xl overflow-x-auto px-4">
        <ul className="mx-auto flex w-max gap-4 whitespace-nowrap text-sm sm:w-auto sm:flex-wrap sm:justify-center sm:gap-y-0">
          {CATEGORIES.map((c) => (
            <li key={c.slug}>
              <Link
                href={categoryPath(c.slug)}
                className="inline-block border-b-2 border-transparent py-2.5 text-ink-soft hover:border-clay hover:text-clay-dark"
              >
                {c.name}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  );
}

"use client";

import Link from "next/link";
import { useState } from "react";

export type CategoryPostItem = { slug: string; title: string; date: string };

const PER_PAGE_OPTIONS = [5, 10, 15, 20, 30];
const PAGE_LINKS = 5; // 한 번에 보여 줄 페이지 번호 수

/** 글 상단: "카테고리명 N개의 글 / 목록열기" → 펼치면 제목·작성일 목록 + 페이지 번호 + n줄 보기 */
export default function CategoryPostsBox({
  categoryName,
  posts,
  currentSlug,
}: {
  categoryName: string;
  posts: CategoryPostItem[];
  currentSlug: string;
}) {
  const currentIndex = Math.max(0, posts.findIndex((p) => p.slug === currentSlug));
  const [open, setOpen] = useState(false);
  const [perPage, setPerPage] = useState(5);
  const [page, setPage] = useState(Math.floor(currentIndex / 5));

  const pageCount = Math.max(1, Math.ceil(posts.length / perPage));
  const rows = posts.slice(page * perPage, page * perPage + perPage);
  const groupStart = Math.floor(page / PAGE_LINKS) * PAGE_LINKS;
  const pages = Array.from({ length: Math.min(PAGE_LINKS, pageCount - groupStart) }, (_, i) => groupStart + i);

  function changePerPage(n: number) {
    setPerPage(n);
    setPage(Math.floor(currentIndex / n)); // 지금 글이 들어 있는 페이지로
  }

  return (
    <section aria-label={`${categoryName} 글 목록`} className="mb-8 rounded-xl border border-stone-200 bg-white px-4 py-4 sm:px-6">
      <div className="flex items-center justify-between gap-3">
        <p className="text-stone-500">
          <strong className="font-bold text-stone-700">{categoryName}</strong> {posts.length}개의 글
        </p>
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          className="shrink-0 text-stone-500 hover:text-emerald-700"
        >
          {open ? "목록닫기" : "목록열기"}
        </button>
      </div>

      {open && (
        <div className="mt-4">
          <div className="flex justify-between border-b border-stone-300 pb-2 text-sm text-stone-400">
            <span>글 제목</span>
            <span>작성일</span>
          </div>
          <ul>
            {rows.map((p) => {
              const current = p.slug === currentSlug;
              return (
                <li key={p.slug} className="flex items-center justify-between gap-4 border-b border-stone-100 py-3 text-sm sm:text-[15px]">
                  <Link
                    href={`/blog/${p.slug}`}
                    aria-current={current ? "page" : undefined}
                    className={`line-clamp-1 hover:underline ${current ? "font-bold text-stone-800" : "text-stone-600"}`}
                  >
                    {p.title}
                  </Link>
                  <span className={`shrink-0 ${current ? "text-stone-600" : "text-stone-400"}`}>{p.date}</span>
                </li>
              );
            })}
          </ul>

          <div className="mt-4 flex flex-col-reverse items-center gap-3 sm:relative sm:block">
            <nav aria-label="목록 페이지" className="flex items-center justify-center gap-1 text-sm">
              {groupStart > 0 && (
                <button type="button" onClick={() => setPage(groupStart - 1)} className="px-2 py-1 text-stone-500 hover:text-emerald-700">
                  ‹ 이전
                </button>
              )}
              {pages.map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setPage(n)}
                  aria-current={n === page ? "page" : undefined}
                  className={`min-w-8 rounded border px-2 py-1 ${n === page ? "border-stone-300 font-bold text-emerald-700" : "border-transparent text-stone-500 hover:text-emerald-700"}`}
                >
                  {n + 1}
                </button>
              ))}
              {groupStart + PAGE_LINKS < pageCount && (
                <button type="button" onClick={() => setPage(groupStart + PAGE_LINKS)} className="px-2 py-1 text-stone-500 hover:text-emerald-700">
                  다음 ›
                </button>
              )}
            </nav>
            <label className="self-end sm:absolute sm:right-0 sm:top-0">
              <span className="sr-only">한 페이지에 보여 줄 글 수</span>
              <select
                value={perPage}
                onChange={(e) => changePerPage(Number(e.target.value))}
                className="rounded border border-stone-300 bg-white px-2 py-1 text-sm text-stone-600"
              >
                {PER_PAGE_OPTIONS.map((n) => (
                  <option key={n} value={n}>
                    {n}줄 보기
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
      )}
    </section>
  );
}

"use client";

import Link from "next/link";
import { useState } from "react";

export type CategoryPostItem = { slug: string; title: string; date: string };

const PER_PAGE_OPTIONS = [5, 10, 15, 20, 30];
const PAGE_LINKS = 5; // 한 번에 보여 줄 페이지 번호 수

/** 글 상단: "카테고리명 · N편 / 같은 주제 글 보기" → 펼치면 제목·작성일 목록 + 페이지 번호 + n줄 보기 */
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
    <section aria-label={`${categoryName} 글 목록`} className="mb-8 rounded-sm border border-line bg-paper px-4 py-4 sm:px-6">
      <div className="flex items-center justify-between gap-3">
        <p className="text-ink-soft">
          <strong className="font-bold text-ink">{categoryName}</strong> · {posts.length}편
        </p>
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          className="shrink-0 text-ink-soft hover:text-clay"
        >
          {open ? "접기 ▴" : "같은 주제 글 보기 ▾"}
        </button>
      </div>

      {open && (
        <div className="mt-4">
          <div className="flex justify-between border-b border-line pb-2 text-sm text-ink-soft/70">
            <span>글 제목</span>
            <span>작성일</span>
          </div>
          <ul>
            {rows.map((p) => {
              const current = p.slug === currentSlug;
              return (
                <li key={p.slug} className="flex items-center justify-between gap-4 border-b border-paper-dark py-3 text-sm sm:text-[15px]">
                  <Link
                    href={`/blog/${p.slug}`}
                    aria-current={current ? "page" : undefined}
                    className={`line-clamp-1 hover:underline ${current ? "font-bold text-ink" : "text-ink-soft"}`}
                  >
                    {p.title}
                  </Link>
                  <span className={`shrink-0 ${current ? "text-ink-soft" : "text-ink-soft/70"}`}>{p.date}</span>
                </li>
              );
            })}
          </ul>

          <div className="mt-4 flex flex-col-reverse items-center gap-3 sm:relative sm:block">
            <nav aria-label="목록 페이지" className="flex items-center justify-center gap-1 text-sm">
              {groupStart > 0 && (
                <button type="button" onClick={() => setPage(groupStart - 1)} className="px-2 py-1 text-ink-soft hover:text-clay">
                  ‹ 이전
                </button>
              )}
              {pages.map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setPage(n)}
                  aria-current={n === page ? "page" : undefined}
                  className={`min-w-8 rounded border px-2 py-1 ${n === page ? "border-line font-bold text-clay" : "border-transparent text-ink-soft hover:text-clay"}`}
                >
                  {n + 1}
                </button>
              ))}
              {groupStart + PAGE_LINKS < pageCount && (
                <button type="button" onClick={() => setPage(groupStart + PAGE_LINKS)} className="px-2 py-1 text-ink-soft hover:text-clay">
                  다음 ›
                </button>
              )}
            </nav>
            <label className="self-end sm:absolute sm:right-0 sm:top-0">
              <span className="sr-only">한 페이지에 보여 줄 글 수</span>
              <select
                value={perPage}
                onChange={(e) => changePerPage(Number(e.target.value))}
                className="rounded border border-line bg-paper px-2 py-1 text-sm text-ink-soft"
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

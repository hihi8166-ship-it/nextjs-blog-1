"use client";

import Link from "next/link";
import { useState } from "react";
import type { CategoryPostItem } from "@/components/CategoryPostsBox";

const PER_PAGE = 5;

/** 글 하단: "이 블로그 [카테고리] 카테고리 글" 5개씩 + 이전/다음 + 전체글 보기 + TOP */
export default function CategoryNeighbors({
  categoryName,
  categoryHref,
  posts,
  currentSlug,
}: {
  categoryName: string;
  categoryHref: string;
  posts: CategoryPostItem[];
  currentSlug: string;
}) {
  const currentIndex = Math.max(0, posts.findIndex((p) => p.slug === currentSlug));
  const pageCount = Math.max(1, Math.ceil(posts.length / PER_PAGE));
  const [page, setPage] = useState(Math.floor(currentIndex / PER_PAGE));
  const rows = posts.slice(page * PER_PAGE, page * PER_PAGE + PER_PAGE);

  return (
    <section className="mt-14 rounded-xl border border-stone-200 bg-white px-4 py-5 sm:px-6">
      <div className="flex items-center justify-between gap-3 border-b border-stone-300 pb-3">
        <h2 className="font-bold text-stone-700">
          이 블로그 <span className="text-emerald-700">{categoryName}</span> 카테고리 글
        </h2>
        <Link href={categoryHref} className="shrink-0 text-sm text-stone-500 hover:text-emerald-700">
          전체글 보기
        </Link>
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
      <div className="relative mt-4 flex items-center justify-center gap-6 text-sm">
        <button
          type="button"
          onClick={() => setPage((n) => n - 1)}
          disabled={page === 0}
          className="text-stone-600 hover:text-emerald-700 disabled:invisible"
        >
          ‹ 이전
        </button>
        <button
          type="button"
          onClick={() => setPage((n) => n + 1)}
          disabled={page >= pageCount - 1}
          className="text-stone-600 hover:text-emerald-700 disabled:invisible"
        >
          다음 ›
        </button>
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          className="absolute right-0 font-semibold text-stone-500 hover:text-emerald-700"
        >
          ▲ TOP
        </button>
      </div>
    </section>
  );
}

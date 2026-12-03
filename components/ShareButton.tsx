"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { PostSource } from "@/lib/posts";

const noopSubscribe = () => () => {};

/**
 * 글 우측 하단 고정 "공유하기" 버튼.
 * 누르면 공유 수단과 함께 이 글이 참조한 원문(출처)을 보여준다.
 */
export default function ShareButton({ url, title, sources }: { url: string; title: string; sources: PostSource[] }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const canNativeShare = useSyncExternalStore(
    noopSubscribe,
    () => typeof navigator.share === "function",
    () => false,
  );

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const onPointer = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("아래 링크를 복사하세요.", url);
    }
  }

  async function nativeShare() {
    try {
      await navigator.share({ title, url });
    } catch {
      // 사용자가 취소한 경우 무시
    }
  }

  const enc = encodeURIComponent;
  const links = [
    { name: "네이버", href: `https://share.naver.com/web/shareView?url=${enc(url)}&title=${enc(title)}` },
    { name: "페이스북", href: `https://www.facebook.com/sharer/sharer.php?u=${enc(url)}` },
    { name: "X", href: `https://twitter.com/intent/tweet?url=${enc(url)}&text=${enc(title)}` },
  ];

  return (
    <div ref={rootRef} className="fixed bottom-4 right-4 z-40 flex flex-col items-end gap-3 sm:bottom-6 sm:right-6">
      {open && (
        <div
          role="dialog"
          aria-label="공유하기"
          className="max-h-[70vh] w-[min(22rem,calc(100vw-2rem))] overflow-y-auto rounded-2xl border border-stone-200 bg-white p-5 text-sm shadow-xl"
        >
          <p className="font-bold text-stone-900">이 글 공유하기</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={copyLink} className="rounded-full bg-emerald-700 px-3 py-1.5 font-medium text-white hover:bg-emerald-800">
              {copied ? "복사됨 ✓" : "링크 복사"}
            </button>
            {links.map((l) => (
              <a
                key={l.name}
                href={l.href}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-full border border-stone-300 px-3 py-1.5 hover:bg-stone-50"
              >
                {l.name}
              </a>
            ))}
            {canNativeShare && (
              <button type="button" onClick={nativeShare} className="rounded-full border border-stone-300 px-3 py-1.5 hover:bg-stone-50">
                다른 앱
              </button>
            )}
          </div>

          <div className="mt-5 border-t border-stone-200 pt-4">
            <p className="font-bold text-stone-900">참조한 내용</p>
            {sources.length === 0 ? (
              <p className="mt-2 text-stone-500">외부 글을 참조하지 않고 작성한 글입니다.</p>
            ) : (
              <>
                <p className="mt-1 text-stone-500">이 글은 아래 원문을 인용해 작성했습니다.</p>
                <ul className="mt-3 flex flex-col gap-3">
                  {sources.map((s) => (
                    <li key={s.url} className="rounded-lg bg-stone-50 p-3">
                      <a href={s.url} target="_blank" rel="noopener" className="font-medium text-emerald-800 underline underline-offset-2">
                        {s.title}
                      </a>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        </div>
      )}
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="dialog"
        className="flex items-center gap-2 rounded-full bg-emerald-700 px-4 py-3 font-semibold text-white shadow-lg hover:bg-emerald-800"
      >
        <svg aria-hidden viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="18" cy="5" r="3" />
          <circle cx="6" cy="12" r="3" />
          <circle cx="18" cy="19" r="3" />
          <path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4" />
        </svg>
        공유하기
      </button>
    </div>
  );
}

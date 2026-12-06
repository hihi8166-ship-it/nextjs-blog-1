import Image from "next/image";
import Link from "next/link";
import type { PostSummary } from "@/lib/posts";
import { getCategory, postPath } from "@/lib/site";
import { formatDate } from "@/lib/format";

/** 목록 한 줄: 카테고리·날짜 → 명조 제목 → 요약 2줄, 오른쪽에 작은 사진 */
export default function PostCard({ post, priority = false }: { post: PostSummary; priority?: boolean }) {
  const category = getCategory(post.category);
  return (
    <article className="group relative flex gap-4 py-6 sm:gap-6">
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-x-2 text-xs text-ink-soft sm:text-sm">
          {category && <span className="font-semibold text-clay">{category.name}</span>}
          {category && <span aria-hidden>·</span>}
          <time dateTime={post.publishAt}>{formatDate(post.publishAt)}</time>
        </p>
        <h3 className="mt-1.5 font-serif text-lg font-bold leading-snug text-ink group-hover:text-clay-dark sm:text-xl">
          {/* 링크 영역을 줄 전체로 확장 */}
          <Link href={postPath(post.slug)} className="after:absolute after:inset-0">
            {post.title}
          </Link>
        </h3>
        {post.description && <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-ink-soft sm:text-[15px]">{post.description}</p>}
      </div>
      {post.thumbnail && (
        <div className="relative aspect-square w-20 shrink-0 self-center overflow-hidden rounded-sm bg-paper-dark sm:aspect-[4/3] sm:w-40">
          <Image
            src={post.thumbnail}
            alt={post.thumbnailAlt || post.title}
            fill
            loading={priority ? "eager" : "lazy"}
            quality={60}
            sizes="(max-width: 640px) 80px, 160px"
            className="object-cover sepia-[.15]"
          />
        </div>
      )}
    </article>
  );
}

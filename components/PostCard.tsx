import Image from "next/image";
import Link from "next/link";
import type { PostSummary } from "@/lib/posts";
import { getCategory, postPath } from "@/lib/site";
import { formatDate } from "@/lib/format";

/** 격자형 글 카드: 사진(4:3) 위 왼쪽에 카테고리, 사진 아래에 제목 2줄 + 날짜 */
export default function PostCard({ post, priority = false }: { post: PostSummary; priority?: boolean }) {
  const category = getCategory(post.category);
  return (
    <article className="group relative flex h-full flex-col">
      <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-stone-100 ring-1 ring-stone-200">
        {post.thumbnail ? (
          <Image
            src={post.thumbnail}
            alt={post.thumbnailAlt || post.title}
            fill
            priority={priority}
            sizes="(max-width: 1024px) 50vw, (max-width: 1280px) 33vw, 280px"
            className="object-cover transition duration-300 group-hover:scale-105"
          />
        ) : (
          <div aria-hidden className="h-full bg-gradient-to-br from-emerald-700 to-emerald-900" />
        )}
        {category && (
          <span className="absolute left-2 top-2 rounded-full bg-white/90 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 shadow-sm sm:left-3 sm:top-3 sm:px-2.5 sm:py-1 sm:text-xs">
            {category.name}
          </span>
        )}
      </div>
      <h3 className="mt-2.5 line-clamp-2 text-sm font-semibold leading-snug text-stone-800 group-hover:text-emerald-800 sm:mt-3 sm:text-base">
        {/* 링크 영역을 카드 전체로 확장 */}
        <Link href={postPath(post.slug)} className="after:absolute after:inset-0">
          {post.title}
        </Link>
      </h3>
      <time dateTime={post.publishAt} className="mt-auto pt-1.5 text-xs text-stone-400 sm:pt-2 sm:text-sm">
        {formatDate(post.publishAt)}
      </time>
    </article>
  );
}

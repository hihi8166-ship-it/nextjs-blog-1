import Image from "next/image";
import Link from "next/link";
import type { PostSummary } from "@/lib/posts";
import { getCategory, postPath } from "@/lib/site";
import { formatDate } from "@/lib/format";

/** 홈 맨 위 최신 글 1개를 크게 보여 주는 카드 (사진 왼쪽, 제목·요약 오른쪽) */
export default function FeaturedPost({ post }: { post: PostSummary }) {
  const category = getCategory(post.category);
  return (
    <article className="group relative grid overflow-hidden rounded-2xl bg-white ring-1 ring-stone-200 transition hover:shadow-lg md:grid-cols-5">
      <div className="relative aspect-[16/9] overflow-hidden bg-stone-100 md:col-span-3 md:aspect-auto md:min-h-80">
        {post.thumbnail ? (
          <Image
            src={post.thumbnail}
            alt={post.thumbnailAlt || post.title}
            fill
            priority
            sizes="(max-width: 768px) 100vw, 700px"
            className="object-cover transition duration-300 group-hover:scale-105"
          />
        ) : (
          <div aria-hidden className="h-full bg-gradient-to-br from-emerald-700 to-emerald-900" />
        )}
        {category && (
          <span className="absolute left-3 top-3 rounded-full bg-white/90 px-2.5 py-1 text-xs font-semibold text-emerald-800 shadow-sm">
            {category.name}
          </span>
        )}
      </div>
      <div className="flex flex-col justify-center gap-3 p-5 sm:p-6 md:col-span-2 md:p-8">
        <span className="text-sm font-semibold text-emerald-700">최신 글</span>
        <h3 className="text-xl font-extrabold leading-snug text-stone-900 group-hover:text-emerald-800 sm:text-2xl">
          <Link href={postPath(post.slug)} className="after:absolute after:inset-0">
            {post.title}
          </Link>
        </h3>
        {post.description && <p className="line-clamp-3 text-stone-600">{post.description}</p>}
        <time dateTime={post.publishAt} className="text-sm text-stone-400">
          {formatDate(post.publishAt)}
        </time>
      </div>
    </article>
  );
}

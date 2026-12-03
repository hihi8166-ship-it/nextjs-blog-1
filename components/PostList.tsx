import type { PostSummary } from "@/lib/posts";
import PostCard from "@/components/PostCard";

/** 글 목록 격자: 휴대폰 2열 → 3열 → 넓은 화면 4열 */
export default function PostList({
  posts,
  columns = 4,
  priorityCount = 4,
}: {
  posts: PostSummary[];
  columns?: 3 | 4;
  priorityCount?: number;
}) {
  if (posts.length === 0) {
    return <p className="rounded-xl bg-stone-50 p-8 text-center text-stone-500">아직 등록된 글이 없습니다. 곧 첫 글이 올라옵니다.</p>;
  }
  const grid = columns === 4 ? "grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" : "grid-cols-2 md:grid-cols-3";
  return (
    <ul className={`grid gap-x-3 gap-y-7 sm:gap-x-6 sm:gap-y-10 ${grid}`}>
      {posts.map((post, i) => (
        <li key={post.slug}>
          <PostCard post={post} priority={i < priorityCount} />
        </li>
      ))}
    </ul>
  );
}

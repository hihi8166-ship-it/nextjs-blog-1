import type { PostSummary } from "@/lib/posts";
import PostCard from "@/components/PostCard";

/** 글 목록: 노트처럼 가로줄로 나뉜 한 열 목록 */
export default function PostList({ posts, priorityCount = 3 }: { posts: PostSummary[]; priorityCount?: number }) {
  if (posts.length === 0) {
    return <p className="border border-dashed border-line p-8 text-center text-ink-soft">아직 등록된 글이 없습니다. 곧 첫 글이 올라옵니다.</p>;
  }
  return (
    <ul className="divide-y divide-line border-y border-line">
      {posts.map((post, i) => (
        <li key={post.slug}>
          <PostCard post={post} priority={i < priorityCount} />
        </li>
      ))}
    </ul>
  );
}

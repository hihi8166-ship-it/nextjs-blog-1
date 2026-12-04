import { formatDate } from "@/lib/format";
import type { Post } from "@/lib/posts";

/**
 * 제목 아래 "이 노트에 대해": 법령 원문 확인 날짜 · 다루는 범위 · 만든 방법(AI 작성 모델, 검토 방식)
 * 법령 원문을 확인한 글(checkedDate 있음)에만 표시한다.
 */
export default function PostInfo({ post }: { post: Post }) {
  if (!post.checkedDate) return null;
  const made = post.aiModel
    ? `AI(${post.aiModel})가 초안을 쓰고, 국가법령정보센터 현행 원문과 인용·숫자를 자동으로 맞춰 본 뒤 올렸습니다. ${
        post.humanReviewed ? "올리기 전에 사람이 한 번 더 읽었습니다." : "사람이 한 편씩 따로 검토하지는 않았습니다."
      }`
    : "직접 작성해 올렸습니다.";
  return (
    <aside aria-label="이 노트에 대해" className="mt-5 border-y border-dashed border-clay/60 py-3 text-sm leading-relaxed text-ink-soft">
      <p>
        <span className="mr-2 inline-block rounded-sm bg-clay px-1.5 py-0.5 text-xs font-bold text-white">법령 원문 확인</span>
        <time dateTime={post.checkedDate}>{formatDate(`${post.checkedDate}T00:00:00+09:00`)}</time>
        {post.scope && <> · {post.scope}</>}
      </p>
      <p className="mt-1.5 text-xs">{made} 실제 가능 여부는 땅과 지역 조례에 따라 다르니 시·군·구청에 꼭 물어보세요.</p>
    </aside>
  );
}

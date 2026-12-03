import { formatDate } from "@/lib/format";
import type { Post } from "@/lib/posts";
import { OPERATOR_NAME, OPERATOR_URL } from "@/lib/site";

/**
 * 글 정보: 자료 확인일 · 적용 범위 · 작성 방식(실제 운영자, AI 작성 모델, 검토 방식)
 * 법령 원문을 확인한 글(checkedDate 있음)에만 표시한다.
 */
export default function PostInfo({ post }: { post: Post }) {
  if (!post.checkedDate) return null;
  const written = post.aiModel
    ? `AI(${post.aiModel})로 초안을 작성하고, 국가법령정보센터 현행 법령 원문과 인용·수치를 자동 대조한 뒤 `
    : "운영자가 작성하고 ";
  const reviewed = post.humanReviewed
    ? "운영자가 검토해 공개했습니다."
    : post.aiModel
      ? "공개했습니다. 사람이 개별 검토하지 않았습니다."
      : "공개했습니다.";
  return (
    <aside aria-label="글 정보" className="mt-5 rounded-lg border border-stone-200 bg-stone-50 p-4 text-sm leading-relaxed text-stone-600">
      <dl className="grid gap-1 sm:grid-cols-[6.5rem_1fr]">
        <dt className="font-semibold text-stone-800">자료 확인일</dt>
        <dd>
          <time dateTime={post.checkedDate}>{formatDate(`${post.checkedDate}T00:00:00+09:00`)}</time>
        </dd>
        {post.scope && (
          <>
            <dt className="font-semibold text-stone-800">적용 범위</dt>
            <dd>{post.scope}</dd>
          </>
        )}
        <dt className="font-semibold text-stone-800">작성 방식</dt>
        <dd>
          {written}
          {reviewed}
        </dd>
        <dt className="font-semibold text-stone-800">운영</dt>
        <dd>
          <a href={OPERATOR_URL} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-stone-900">
            {OPERATOR_NAME}
          </a>
        </dd>
      </dl>
      <p className="mt-2 text-xs text-stone-500">
        법령 일반 정보입니다. 실제 신고·설치 가능 여부는 부지와 지역 조례에 따라 다르므로 관할 시·군·구청에 확인하세요.
      </p>
    </aside>
  );
}

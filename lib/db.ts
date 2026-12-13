// Supabase(프로젝트 myplatformlab) 연결 정보와 표 ↔ 글 변환.
// 화면(lib/posts.ts)과 발행 스크립트(scripts/auto-post)가 함께 쓰므로 Node 타입 제거로 실행 가능한 문법만 쓴다.

import type { PostFile } from "./post-file";

/** 이 블로그 전용 스키마·버킷. 같은 프로젝트의 다른 블로그와 섞이지 않도록 환경변수로 바꾸지 못하게 고정한다 */
export const DB_SCHEMA = "blog_choinseo";
export const IMAGE_BUCKET = "choinseo-images";

/** Storage 공개 이미지 주소의 앞부분 (끝에 / 포함). 환경변수가 없으면 빈 문자열 */
export const IMAGE_BASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL
  ? `${process.env.NEXT_PUBLIC_SUPABASE_URL.replace(/\/+$/, "")}/storage/v1/object/public/${IMAGE_BUCKET}/`
  : "";

/** scheduled: publishAt에 공개 | held: 검증 미통과로 보류 */
export type PostStatus = "scheduled" | "held";
export type PostRow = Record<string, unknown>;

/** DB 시각(UTC) → 한국 시각 ISO 문자열 (예: 2026-12-05T08:00:00+09:00). 형식이 같아 문자열 비교 = 시간 비교 */
export function kstIso(value: string): string {
  return `${new Date(new Date(value).getTime() + 9 * 3_600_000).toISOString().slice(0, 19)}+09:00`;
}

/** 조회하지 않은 열은 빈 값이 된다 */
export function rowToPost(r: PostRow): PostFile & { status: PostStatus } {
  const text = (v: unknown) => (v == null ? null : String(v));
  const list = <T>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);
  return {
    slug: String(r.slug),
    status: r.status as PostStatus,
    title: String(r.title),
    description: text(r.description) ?? "",
    category: String(r.category),
    tags: list(r.tags),
    publishAt: kstIso(String(r.publish_at)),
    updatedAt: kstIso(String(r.updated_at)),
    thumbnail: text(r.thumbnail),
    thumbnailAlt: text(r.thumbnail_alt),
    images: list(r.images),
    aiModel: text(r.ai_model),
    topicKey: text(r.topic_key),
    checkedDate: text(r.checked_date),
    scope: text(r.scope),
    sources: list(r.sources),
    humanReviewed: r.human_reviewed === true,
    reviewNotes: list(r.review_notes),
    runKey: text(r.run_key),
    content: text(r.content) ?? "",
  };
}

export function postToRow(p: PostFile, status: PostStatus): PostRow {
  return {
    slug: p.slug,
    status,
    title: p.title,
    description: p.description,
    category: p.category,
    tags: p.tags,
    publish_at: p.publishAt,
    updated_at: p.updatedAt,
    thumbnail: p.thumbnail,
    thumbnail_alt: p.thumbnailAlt,
    images: p.images,
    ai_model: p.aiModel,
    topic_key: p.topicKey,
    checked_date: p.checkedDate,
    scope: p.scope,
    sources: p.sources,
    human_reviewed: p.humanReviewed,
    review_notes: p.reviewNotes,
    run_key: p.runKey,
    content: p.content,
  };
}

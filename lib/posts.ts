import "server-only";
import { createClient } from "@supabase/supabase-js";
import { cacheLife } from "next/cache";
import { DB_SCHEMA, type PostRow, rowToPost } from "@/lib/db";
import { type PostFile, isPublic } from "@/lib/post-file";
import { markdownToPlainText } from "@/lib/text";

export type { PostFile, PostImage, PostSource } from "@/lib/post-file";
export type Post = PostFile;
export type PostSummary = Omit<PostFile, "content" | "sources" | "images" | "reviewNotes" | "runKey">;

// 예약 공개: 글은 미리 DB(blog_choinseo.posts)에 넣어 두고 publish_at이 지난 글만 보여 준다.
// 방문자용(anon) 키만 쓰므로 보류 글과 공개 전 글은 DB 규칙(RLS)이 돌려주지 않는다.
// 목록·글 페이지는 아래 캐시를 5분마다 다시 만들어(ISR) 재배포 없이 발행 시각에 맞춰 공개된다.
// 조회에 실패하면 빈 목록 대신 오류를 낸다. 그래야 직전에 만든 화면이 유지된다.
// (cacheComponents가 켜져 있어 route segment의 revalidate 대신 'use cache' + cacheLife를 쓴다)
const SUMMARY = "slug, status, title, description, category, tags, publish_at, updated_at, thumbnail, thumbnail_alt, ai_model, topic_key, checked_date, scope, human_reviewed";
const PAGE = 1000; // Supabase가 한 번에 돌려주는 최대 개수

function publicDb() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error("환경변수가 없습니다: NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY");
  return createClient(url, key, { db: { schema: DB_SCHEMA as string }, auth: { persistSession: false, autoRefreshToken: false } });
}

function summarize(row: PostRow): PostSummary {
  const { content, sources, images, reviewNotes, runKey, status, ...rest } = rowToPost(row); // eslint-disable-line @typescript-eslint/no-unused-vars
  return rest;
}

/** 공개된 글(본문 제외), 최신순 (캐시 없이 지금 시각 기준. sitemap·RSS가 요청마다 쓴다) */
export async function loadPublicPosts(): Promise<PostSummary[]> {
  const db = publicDb();
  const rows: PostRow[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await db.from("posts").select(SUMMARY).order("publish_at", { ascending: false }).order("slug").range(from, from + PAGE - 1);
    if (error) throw new Error(`글 목록을 읽지 못했습니다: ${error.message}`);
    rows.push(...(data as unknown as PostRow[]));
    if (data.length < PAGE) break;
  }
  const now = Date.now();
  return rows.map(summarize).filter((p) => isPublic(p, now));
}

/** 공개 글 목록 (최신순). 5분 캐시 */
export async function getPublishedPosts(limit?: number): Promise<PostSummary[]> {
  "use cache";
  cacheLife({ stale: 60, revalidate: 300, expire: 86_400 });
  const posts = await loadPublicPosts();
  return limit ? posts.slice(0, limit) : posts;
}

export async function getPostsByCategory(category: string): Promise<PostSummary[]> {
  "use cache";
  cacheLife({ stale: 60, revalidate: 300, expire: 86_400 });
  return (await loadPublicPosts()).filter((p) => p.category === category);
}

/** 공개된 글 1편 (공개 전이면 null). 5분 캐시 */
export async function getPostBySlug(slug: string): Promise<PostFile | null> {
  "use cache";
  cacheLife({ stale: 60, revalidate: 300, expire: 86_400 });
  const { data, error } = await publicDb().from("posts").select(`${SUMMARY}, images, sources, content`).eq("slug", slug.normalize("NFC")).maybeSingle();
  if (error) throw new Error(`글을 읽지 못했습니다: ${error.message}`);
  if (!data) return null;
  const { status, ...post } = rowToPost(data as unknown as PostRow); // eslint-disable-line @typescript-eslint/no-unused-vars
  return isPublic(post, Date.now()) ? post : null;
}

/** 검색 결과 설명용: 요약이 비어 있으면 본문 앞부분으로 대체 */
export function postDescription(post: Pick<PostFile, "description"> & { content?: string }): string {
  return post.description.trim() || markdownToPlainText(post.content ?? "", 150);
}

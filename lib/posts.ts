import "server-only";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { cacheLife } from "next/cache";
import { type PostFile, isPublic, parsePostFile } from "@/lib/post-file";
import { markdownToPlainText } from "@/lib/text";

export type { PostFile, PostImage, PostSource } from "@/lib/post-file";
export type Post = PostFile;
export type PostSummary = Omit<PostFile, "content" | "sources" | "images" | "reviewNotes">;

// 예약 공개: 글은 미리 커밋해 두고 publishAt이 지난 글만 보여 준다.
// 목록·글 페이지는 아래 캐시를 5분마다 다시 만들어(ISR) 재배포 없이 발행 시각에 맞춰 공개된다.
// (cacheComponents가 켜져 있어 route segment의 revalidate 대신 'use cache' + cacheLife를 쓴다)
const POSTS_DIR = path.join(process.cwd(), "content", "posts");

/** content/posts의 모든 글 (공개 전 글 포함). 읽을 수 없는 파일은 건너뛰고 로그를 남긴다 */
async function readAllPosts(): Promise<PostFile[]> {
  let names: string[];
  try {
    names = await readdir(POSTS_DIR);
  } catch {
    return [];
  }
  const posts: PostFile[] = [];
  for (const name of names.filter((n) => n.endsWith(".md"))) {
    try {
      posts.push(parsePostFile(name.slice(0, -3), await readFile(path.join(POSTS_DIR, name), "utf8")));
    } catch (e) {
      console.error(`[posts] ${name} 읽기 실패: ${(e as Error).message}`);
    }
  }
  return posts;
}

/** 공개된 글, 최신순 (캐시 없이 지금 시각 기준. sitemap·RSS가 요청마다 쓴다) */
export async function loadPublicPosts(now: number = Date.now()): Promise<PostFile[]> {
  return (await readAllPosts())
    .filter((p) => isPublic(p, now))
    .sort((a, b) => b.publishAt.localeCompare(a.publishAt) || a.slug.localeCompare(b.slug));
}

function summarize(p: PostFile): PostSummary {
  const { content, sources, images, reviewNotes, ...rest } = p; // eslint-disable-line @typescript-eslint/no-unused-vars
  return rest;
}

/** 공개 글 목록 (최신순). 5분 캐시 */
export async function getPublishedPosts(limit?: number): Promise<PostSummary[]> {
  "use cache";
  cacheLife({ stale: 60, revalidate: 300, expire: 86_400 });
  const posts = (await loadPublicPosts()).map(summarize);
  return limit ? posts.slice(0, limit) : posts;
}

export async function getPostsByCategory(category: string): Promise<PostSummary[]> {
  "use cache";
  cacheLife({ stale: 60, revalidate: 300, expire: 86_400 });
  return (await loadPublicPosts()).filter((p) => p.category === category).map(summarize);
}

/** 공개된 글 1편 (공개 전이면 null). 5분 캐시 */
export async function getPostBySlug(slug: string): Promise<PostFile | null> {
  "use cache";
  cacheLife({ stale: 60, revalidate: 300, expire: 86_400 });
  return (await loadPublicPosts()).find((p) => p.slug === slug.normalize("NFC")) ?? null;
}

/** 검색 결과 설명용: 요약이 비어 있으면 본문 앞부분으로 대체 */
export function postDescription(post: Pick<PostFile, "description"> & { content?: string }): string {
  return post.description.trim() || markdownToPlainText(post.content ?? "", 150);
}

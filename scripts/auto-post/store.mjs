// 글·이미지 저장소: Supabase 스키마 blog_choinseo의 posts 표, 버킷 choinseo-images
// 서버 전용 키(SUPABASE_SERVICE_ROLE_KEY)를 쓰므로 화면 코드에서 import하지 않는다.

import { createClient } from "@supabase/supabase-js";
import { DB_SCHEMA, IMAGE_BUCKET, postToRow, rowToPost } from "../../lib/db.ts";
import { env, requireEnv } from "./common.mjs";

let client;
export function db() {
  if (!client) {
    requireEnv(["NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"]);
    client = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
      db: { schema: DB_SCHEMA },
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return client;
}

/** Supabase 응답 → data. 오류면 던진다 */
export function unwrap({ data, error }, what) {
  if (error) throw new Error(`${what} 실패: ${error.message}`);
  return data;
}

const PAGE = 1000;

/** 예약·공개 글 + 보류 글, 최신 공개 시각 순 */
export async function readAllPosts() {
  const rows = [];
  for (let from = 0; ; from += PAGE) {
    const page = unwrap(await db().from("posts").select("*").order("publish_at", { ascending: false }).order("slug").range(from, from + PAGE - 1), "글 목록 조회");
    rows.push(...page);
    if (page.length < PAGE) return rows.map(rowToPost);
  }
}

/** 같은 slug가 없도록 번호를 붙인다 */
export function uniqueSlug(base, posts) {
  const taken = new Set(posts.map((p) => p.slug));
  if (!taken.has(base)) return base;
  for (let n = 2; ; n++) if (!taken.has(`${base}-${n}`)) return `${base}-${n}`;
}

/** 새 글 저장 (같은 slug나 회차가 이미 있으면 오류) */
export async function writePost(post, status) {
  unwrap(await db().from("posts").insert(postToRow(post, status)), "글 저장");
}

/** 가공한 WebP 이미지를 올리고 공개 주소를 돌려준다. 파일 이름의 Pixabay id로 재사용 여부를 가린다 (<id>.v2.webp: 가공본) */
export async function uploadImage(id, buffer) {
  const path = `pixabay/${id}.v2.webp`;
  const bucket = db().storage.from(IMAGE_BUCKET);
  unwrap(await bucket.upload(path, buffer, { contentType: "image/webp", cacheControl: "31536000", upsert: true }), "이미지 업로드");
  return bucket.getPublicUrl(path).data.publicUrl;
}

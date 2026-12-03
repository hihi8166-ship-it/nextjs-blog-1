// 글 파일 저장소: content/posts(공개·예약 글), content/drafts(보류 초안)

import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parsePostFile, serializePostFile } from "../../lib/post-file.ts";
import { DRAFTS_DIR, POSTS_DIR } from "./common.mjs";

/** 폴더의 글 파일 목록. 읽지 못한 파일은 경고만 하고 건너뛴다 */
export function readDir(dir, folder) {
  if (!existsSync(dir)) return [];
  const out = [];
  for (const name of readdirSync(dir)) {
    if (!name.endsWith(".md") || name === "README.md") continue;
    const slug = name.slice(0, -3).normalize("NFC");
    try {
      out.push({ ...parsePostFile(slug, readFileSync(join(dir, name), "utf8")), folder });
    } catch (e) {
      console.warn(`  ⚠ ${folder}/${name}: ${e.message}`);
    }
  }
  return out;
}

/** 공개·예약 글 + 보류 초안, 최신 공개 시각 순 */
export function readAllFiles({ postsDir = POSTS_DIR, draftsDir = DRAFTS_DIR } = {}) {
  return [...readDir(postsDir, "posts"), ...readDir(draftsDir, "drafts")].sort((a, b) => b.publishAt.localeCompare(a.publishAt));
}

/** 같은 slug가 글·초안 어디에도 없도록 번호를 붙인다 */
export function uniqueSlug(base, files) {
  const taken = new Set(files.map((f) => f.slug));
  if (!taken.has(base)) return base;
  for (let n = 2; ; n++) if (!taken.has(`${base}-${n}`)) return `${base}-${n}`;
}

/** 글 저장. 반환: 저장한 파일의 저장소 기준 경로 */
export function writePost(post, folder, { postsDir = POSTS_DIR, draftsDir = DRAFTS_DIR } = {}) {
  const dir = folder === "drafts" ? draftsDir : postsDir;
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, `${post.slug}.md`), serializePostFile(post));
  return `content/${folder}/${post.slug}.md`;
}

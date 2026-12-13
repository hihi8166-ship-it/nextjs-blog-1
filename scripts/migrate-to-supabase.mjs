#!/usr/bin/env node
// 저장소 파일(content/, data/runs.json, public/images/pixabay) → Supabase(blog_choinseo) 이전. 원본 파일은 바꾸지 않는다.
//   node --env-file=.env scripts/migrate-to-supabase.mjs          # 옮길 내용만 확인
//   node --env-file=.env scripts/migrate-to-supabase.mjs --write  # 실제로 옮기기
//   … --write --overwrite                                         # 이미 있는 글·회차도 파일 내용으로 덮어쓰기
// 기본은 DB에 이미 있는 글·회차를 덮어쓰지 않는다. --overwrite는 사이트를 DB로 전환하기 전까지만 쓴다 (전환 뒤에는 DB가 원본).

import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { postToRow } from "../lib/db.ts";
import { parsePostFile } from "../lib/post-file.ts";
import { ROOT, patchConsole } from "./auto-post/common.mjs";
import { runToRow } from "./auto-post/runs.mjs";
import { db, unwrap, uploadImage } from "./auto-post/store.mjs";

patchConsole();
const write = process.argv.includes("--write");
const ignoreDuplicates = !process.argv.includes("--overwrite");
const IMAGE_PATH = /\/images\/pixabay\/(\d+)\.webp/g;

const posts = [];
for (const [folder, status] of [["posts", "scheduled"], ["drafts", "held"]]) {
  const dir = join(ROOT, "content", folder);
  if (!existsSync(dir)) continue;
  for (const name of readdirSync(dir).filter((n) => n.endsWith(".md") && n !== "README.md")) {
    posts.push({ status, post: parsePostFile(name.slice(0, -3), readFileSync(join(dir, name), "utf8")) });
  }
}
const runs = Object.entries(JSON.parse(readFileSync(join(ROOT, "data", "runs.json"), "utf8")).runs);

const ids = new Set();
for (const { post } of posts) for (const m of JSON.stringify(post).matchAll(IMAGE_PATH)) ids.add(m[1]);
const fileOf = (id) => join(ROOT, "public", "images", "pixabay", `${id}.webp`);
const missing = [...ids].filter((id) => !existsSync(fileOf(id)));
if (missing.length) throw new Error(`이미지 파일이 없습니다: ${missing.join(", ")}`);

console.log(`글 ${posts.length}편 (예약·공개 ${posts.filter((p) => p.status === "scheduled").length}, 보류 ${posts.filter((p) => p.status === "held").length}), 회차 ${runs.length}개, 이미지 ${ids.size}개`);
if (!write) {
  console.log("확인만 했습니다. 실제로 옮기려면 --write를 붙이세요.");
} else {
  const urls = new Map();
  for (const id of ids) urls.set(id, await uploadImage(id, readFileSync(fileOf(id))));
  const rows = posts.map(({ post, status }) => JSON.parse(JSON.stringify(postToRow(post, status)).replace(IMAGE_PATH, (_, id) => urls.get(id))));
  const addedPosts = unwrap(await db().from("posts").upsert(rows, { onConflict: "slug", ignoreDuplicates }).select("slug"), "글 이전");
  const addedRuns = unwrap(await db().from("runs").upsert(runs.map(([key, run]) => runToRow(key, run)), { onConflict: "run_key", ignoreDuplicates }).select("run_key"), "회차 이전");
  console.log(`완료: 이미지 ${urls.size}개 업로드, 글 ${addedPosts.length}편·회차 ${addedRuns.length}개 ${ignoreDuplicates ? "새로 추가 (나머지는 이미 있음)" : "추가·갱신"}`);
}

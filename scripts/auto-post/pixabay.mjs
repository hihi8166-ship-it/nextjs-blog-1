// Pixabay 이미지 검색·다운로드·WebP 변환.
// - 글 내용과 직접 관련된 사진만 쓴다: 검색어 단어가 이미지 태그에 실제로 들어 있어야 후보가 된다.
// - 맞는 사진이 없으면 null을 돌려준다 (무관한 기본 사진으로 채우지 않는다).
// - Pixabay API 약관상 이미지 URL을 영구적으로 직접 링크(hotlink)하면 안 되므로 내려받아
//   가로 1600px 이하 WebP로 바꿔 public/images/pixabay/<id>.webp 에 저장한다 (저장소에 커밋되어 사이트와 함께 배포).
// - 라이선스: Pixabay Content License (https://pixabay.com/service/license-summary/) — 출처 표기는 의무가 아니지만 기록·표시한다.

import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";

export const PIXABAY_LICENSE = { name: "Pixabay Content License", url: "https://pixabay.com/service/license-summary/" };

// 블로그 주제와 맞지 않거나 부적절한 사진 제외 (예: "camping site" 검색 시 강제수용소 사진이 나온다)
const BLOCKED_TAGS =
  /\b(auschwitz|dachau|concentration|holocaust|nazi\w*|genocide|massacre|prison\w*|war|wars|military|soldiers?|weapons?|guns?|cemetery|graves?|funeral|death|blood|skull|accident|disaster|virtual reality|vr|woman|man|girl|boy|people|person|model|portrait|sexy|fashion|abandoned|ruins?|derelict|decay\w*|lost place|cats?|dogs?|kitten|puppy|street|city|urban|night)\b/i;

const GENERIC = new Set(["photo", "image", "korea", "korean", "the", "and", "of", "in", "a"]);

async function search(key, query) {
  const params = new URLSearchParams({
    key,
    q: query.slice(0, 100),
    lang: "en",
    image_type: "photo",
    orientation: "horizontal",
    safesearch: "true",
    min_width: "1200",
    order: "popular",
    per_page: "50",
  });
  const res = await fetch(`https://pixabay.com/api/?${params}`, { signal: AbortSignal.timeout(30_000) });
  if (!res.ok) throw new Error(`Pixabay 검색 실패 HTTP ${res.status}`);
  const json = await res.json();
  return json.hits ?? [];
}

/** 검색어 단어 중 이미지 태그에 들어 있는 비율 */
export function relevance(query, tags) {
  const words = query.toLowerCase().split(/\s+/).filter((w) => w.length >= 3 && !GENERIC.has(w));
  if (words.length === 0) return 0;
  const t = tags.toLowerCase();
  return words.filter((w) => t.includes(w) || t.includes(w.replace(/s$/, ""))).length / words.length;
}

/**
 * 검색어와 관련된 아직 쓰지 않은 사진. 관련도 0.5 미만이면 쓰지 않는다.
 * 반환: { id, author, pageURL, imageURL, tags, relevance } | null
 */
export async function findImage(key, query, usedIds) {
  if (!query) return null;
  const hits = (await search(key, query))
    .filter((h) => !usedIds.has(String(h.id)) && !h.isAiGenerated && !BLOCKED_TAGS.test(h.tags))
    .map((h) => ({ h, score: relevance(query, h.tags) }))
    .filter((x) => x.score >= 0.5)
    .sort((a, b) => b.score - a.score || b.h.likes - a.h.likes);
  const best = hits[0]?.h;
  if (!best) return null;
  usedIds.add(String(best.id));
  return {
    id: String(best.id),
    author: best.user,
    pageURL: best.pageURL,
    imageURL: best.largeImageURL || best.webformatURL,
    tags: best.tags,
    relevance: hits[0].score,
  };
}

export async function downloadImage(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(60_000) });
  if (!res.ok) throw new Error(`이미지 다운로드 실패 HTTP ${res.status}`);
  const contentType = res.headers.get("content-type") || "image/jpeg";
  return { buffer: Buffer.from(await res.arrayBuffer()), contentType };
}

export const MAX_WIDTH = 1600;

/** 가로 MAX_WIDTH px 이하 WebP로 변환 (메타데이터 제거). 반환: { buffer, width, height } */
export async function toWebp(input) {
  const { data, info } = await sharp(input).rotate().resize({ width: MAX_WIDTH, withoutEnlargement: true }).webp({ quality: 80 }).toBuffer({ resolveWithObject: true });
  return { buffer: data, width: info.width, height: info.height };
}

/** 사진을 내려받아 WebP로 저장. 반환: 사이트 경로(/images/pixabay/<id>.webp) */
export async function saveImage(found, dir) {
  const { buffer } = await downloadImage(found.imageURL);
  const webp = await toWebp(buffer);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, `${found.id}.webp`), webp.buffer);
  return { url: `/images/pixabay/${found.id}.webp`, width: webp.width, height: webp.height, bytes: webp.buffer.length };
}

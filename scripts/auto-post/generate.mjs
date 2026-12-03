// 글 생성: 다가오는 회차의 글을 미리 만들어 publishAt(회차 시각)과 함께 파일로 저장한다.
//  - 검증·검토 통과 → content/posts/<slug>.md  (publishAt이 지나면 사이트에 자동 공개)
//  - 미통과        → content/drafts/<slug>.md (reviewNotes에 사유. 운영자가 고쳐 content/posts로 옮겨야 공개)
//  - 이미지는 public/images/pixabay/<id>.webp, 회차 기록은 data/runs.json. 커밋·푸시는 워크플로가 한다.

import { SISTER_SITE, SITE_URL } from "../../lib/site.ts";
import { slugify } from "../../lib/slug.ts";
import { GITHUB_RUN, IMAGES_DIR, SourceError, createNotes, env, errorKind, kstYmd, redact, requireEnv, summary } from "./common.mjs";
import { buildReferences, composeMarkdown, reviewText } from "./compose.mjs";
import { createWriter, exaoneStatus, reviewDraft, takeModelsUsed } from "./exaone.mjs";
import { fetchLaws, selectEvidence } from "./laws.mjs";
import { PIXABAY_LICENSE, findImage, saveImage } from "./pixabay.mjs";
import { claimSlot, finishSlot, loadRuns, saveRuns } from "./runs.mjs";
import { upcomingSlots } from "./slot.mjs";
import { readAllFiles, uniqueSlug, writePost } from "./store.mjs";
import { FACETS, findOverlap, rankTopics, similarity } from "./topics.mjs";
import { CATEGORY_SLUGS, repairQuotes, validateDraft } from "./validate.mjs";

const MAX_REVISIONS = 2;
const SLOT_BUDGET_MS = 60 * 60_000; // 회차 하나에 쓰는 최대 시간
const RUN_BUDGET_MS = 280 * 60_000; // 워크플로 제한(300분) 전에 정리하고 커밋 단계로 넘긴다

/** 생성 모드: 다가오는 회차 중 글이 없는 회차를 채운다 */
export async function generateMode({ dryRun, trigger, topic: forcedTopic, now = new Date() }) {
  requireEnv(["PIXABAY_API_KEY"]);
  if (!env.EXAONE_API_KEY && !env.OPENAI_API_KEY) throw new Error("환경변수가 없습니다: EXAONE_API_KEY 또는 OPENAI_API_KEY");
  const started = Date.now();
  const slots = upcomingSlots(now);
  console.log(`▶ 글 생성 ${dryRun ? "(dry-run) " : ""}— 대상 회차 ${slots.map((s) => s.key).join(", ") || "없음"}`);
  const lines = [`## 글 생성${dryRun ? " (dry-run: 파일을 쓰지 않음)" : ""}`, ""];
  const data = loadRuns();
  let processed = 0;
  let failed = 0;

  for (const slot of slots) {
    if (Date.now() - started > RUN_BUDGET_MS - SLOT_BUDGET_MS) {
      lines.push(`- ⏱ 시간 제한으로 ${slot.key} 이후는 다음 실행에서 처리`);
      break;
    }
    if (!dryRun) {
      // 이전 실행이 글을 저장한 뒤 기록만 못 남겼다면 그 글을 결과로 확정한다
      const prior = readAllFiles().find((f) => f.runKey === slot.key);
      if (prior && !["scheduled", "held"].includes(data.runs[slot.key]?.status)) {
        finishSlot(data, slot.key, { slotAt: slot.at.toISOString(), status: prior.folder === "posts" ? "scheduled" : "held", slug: prior.slug, topicKey: prior.topicKey, attempts: data.runs[slot.key]?.attempts ?? 1 });
        saveRuns(data);
        lines.push(`- ${slot.key}: 이미 저장된 글로 확정 (${prior.folder}/${prior.slug}.md)`);
        continue;
      }
      const claim = claimSlot(data, slot, { trigger, githubRun: GITHUB_RUN });
      if (!claim.claimed) {
        console.log(`  ⏭ ${slot.key}: ${claim.reason}`);
        lines.push(`- ⏭ ${slot.key}: ${claim.reason}`);
        continue;
      }
      console.log(`\n■ 회차 ${slot.key} (시도 ${claim.attempt})`);
    } else {
      console.log(`\n■ 회차 ${slot.key} (dry-run)`);
    }
    processed++;
    const { list, note } = createNotes();
    try {
      const result = await generateSlot(slot, { dryRun, note, forcedTopic, deadline: Date.now() + SLOT_BUDGET_MS });
      if (!dryRun) finishSlot(data, slot.key, { ...result.record, notes: list });
      lines.push(...result.summary);
    } catch (e) {
      failed++;
      const kind = errorKind(e);
      const message = redact(e.message).slice(0, 500);
      console.error(`  ✖ ${slot.key} 실패 [${kind}] ${message}`);
      if (!dryRun) finishSlot(data, slot.key, { status: "failed", errorKind: kind, error: message, notes: list });
      lines.push(`- ✖ ${slot.key} 실패 [${kind}] ${message} — 다음 생성 실행에서 재시도`);
    }
    if (!dryRun) saveRuns(data); // 회차마다 저장 (중간에 끊겨도 앞 회차 기록은 남는다)
    if (dryRun) break; // dry-run은 한 회차만
  }
  if (processed === 0) lines.push("- 새로 만들 회차가 없습니다 (모두 글이 있음)");
  const blocked = exaoneStatus();
  if (blocked) lines.push("", `> ⚠ EXAONE 사용 불가: ${blocked}${env.OPENAI_API_KEY ? " — GPT-5 mini로 대체" : ""}`);
  summary(lines);
  if (failed) process.exitCode = 1;
}

/** 대표 사진 대체 검색어 (카테고리별, 위에서부터 시도). alt는 사진 내용 설명 */
export const HERO_FALLBACK = {
  "농어촌민박-신고": [
    { query: "countryside house village", alt: "시골 마을에 자리한 단독주택" },
    { query: "rural house garden", alt: "마당이 있는 시골 주택" },
  ],
  "농어촌민박-시설기준": [
    { query: "guest room bed wooden", alt: "나무 가구가 놓인 깔끔한 객실" },
    { query: "countryside house interior", alt: "시골 주택의 실내 모습" },
  ],
  "농어촌민박-운영": [
    { query: "breakfast table countryside", alt: "시골집 식탁에 차려진 아침 식사" },
    { query: "rural guesthouse", alt: "시골 마을의 작은 숙소 건물" },
  ],
  "농막-설치": [
    { query: "farm shed field", alt: "밭 한쪽에 놓인 작은 농업용 창고" },
    { query: "garden shed wooden", alt: "텃밭 옆 나무로 지은 작은 창고" },
  ],
  "농촌체류형-쉼터": [
    { query: "small cabin countryside", alt: "시골 들판에 지어진 작은 오두막" },
    { query: "tiny house nature", alt: "자연 속에 놓인 소형 주택" },
  ],
  "농지-취득-관리": [
    { query: "farmland field aerial", alt: "위에서 내려다본 구획된 농경지" },
    { query: "vegetable garden field", alt: "채소가 자라는 텃밭" },
  ],
  "건축-소방-위생": [
    { query: "fire extinguisher", alt: "벽에 걸린 소화기" },
    { query: "smoke detector ceiling", alt: "천장에 설치된 화재 감지기" },
  ],
  "세금-기초": [
    { query: "calculator documents desk", alt: "책상 위의 계산기와 서류" },
    { query: "tax documents", alt: "세금 관련 서류와 필기구" },
  ],
  default: [
    { query: "countryside landscape", alt: "시골 들판과 산이 보이는 풍경" },
    { query: "farm field village", alt: "농촌 마을과 밭이 보이는 풍경" },
    { query: "green field nature", alt: "푸른 들판이 있는 자연 풍경" },
  ],
};

/** 글들의 대표·본문 이미지에서 Pixabay 사진 id (/images/pixabay/<id>.webp 또는 Pixabay 원본 주소) */
export function usedPixabayIds(posts) {
  const ids = new Set();
  for (const p of posts) {
    for (const img of [{ url: p.thumbnail }, ...(p.images ?? [])]) {
      const m = String(img?.url ?? "").match(/\/pixabay\/(\d+)\./) ?? String(img?.pageURL ?? "").match(/-(\d+)\/?$/);
      if (m) ids.add(m[1]);
    }
  }
  return ids;
}

/** 자매 사이트(관광농원·야영장·농지전용 안내) RSS에서 주제와 이어지는 글 1개. 없으면 사이트 첫 화면 */
export function pickSisterPost(items, words) {
  if (!words?.length) return null;
  const hit = items.find((it) => words.some((w) => it.title.includes(w)));
  return hit ? { ...hit, siteName: SISTER_SITE.name } : { title: `${SISTER_SITE.name} 첫 화면`, url: SISTER_SITE.url, siteName: SISTER_SITE.name };
}

export function parseRssItems(xml) {
  const decode = (s) => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').trim();
  return [...String(xml).matchAll(/<item>([\s\S]*?)<\/item>/g)]
    .map((m) => ({ title: decode(m[1].match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? ""), url: decode(m[1].match(/<link>([\s\S]*?)<\/link>/)?.[1] ?? "") }))
    .filter((it) => it.title && /^https:\/\/(www\.)?aiden\.co\.im\//.test(it.url));
}

async function fetchSisterItems() {
  const res = await fetch(`${SISTER_SITE.url}/rss.xml`, { signal: AbortSignal.timeout(20_000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return parseRssItems(await res.text());
}

/** 한국 시간 회차 → publishAt 문자열 (예: 2026-12-05T08:00:00+09:00) */
export const publishAtOf = (slot) => `${slot.date}T${slot.time}:00+09:00`;

/** 회차 하나: 주제 → 근거 → 원고·검증·검토 → 이미지 → 저장 */
export async function generateSlot(slot, { dryRun, note, forcedTopic, deadline }) {
  takeModelsUsed(); // 이전 회차에서 남은 기록 비우기
  const files = readAllFiles();
  const now = Date.now();
  const livePosts = files.filter((p) => p.folder === "posts" && new Date(p.publishAt).getTime() <= now);

  // 1. 주제 선정 + 근거 확보
  let ranked = rankTopics(files);
  if (forcedTopic) {
    if (!dryRun) throw new Error("--topic은 dry-run에서만 쓸 수 있습니다");
    ranked = ranked.filter((t) => t.key === forcedTopic);
    if (!ranked.length) throw new Error(`주제를 찾을 수 없거나 이미 사용됨: ${forcedTopic}`);
  }
  const lawCache = new Map();
  let topic = null;
  let evidence = [];
  let laws = [];
  const sourceFailures = [];
  for (const t of ranked) {
    const overlap = findOverlap(t, files);
    if (overlap) {
      note("overlap", { topic: t.key, post: `${overlap.post.folder}/${overlap.post.slug}`, score: Number(overlap.score.toFixed(2)), reason: overlap.reason });
      continue;
    }
    const fetched = await fetchLaws(t.laws.filter((k) => !lawCache.has(k)));
    for (const l of fetched.laws) lawCache.set(l.key, l);
    for (const f of fetched.failures) {
      lawCache.set(f.key, null);
      sourceFailures.push(f);
      note("source", `${f.name} 원문 조회 실패: ${f.error}`);
    }
    laws = t.laws.map((k) => lawCache.get(k)).filter(Boolean);
    evidence = selectEvidence(laws, t);
    if (evidence.length >= 3) {
      topic = { ...t, facetLabel: FACETS[t.facet] };
      break;
    }
    note("source", `${t.key}: 관련 조문 ${evidence.length}개 — 근거 부족으로 다음 주제`);
  }
  if (!topic) {
    if (sourceFailures.length) throw new SourceError(`법령 원문을 확보하지 못했습니다: ${sourceFailures.map((f) => f.name).join(", ")}`);
    return { record: { status: "skipped", error: "쓸 수 있는 주제 없음 (모두 사용했거나 기존 글과 겹침)" }, summary: [`- ⏭ ${slot.key}: 쓸 수 있는 새 주제가 없음 — lib/topics.ts에 주제 추가 필요`] };
  }
  const checkedDate = kstYmd();
  note("topic", { key: topic.key, question: topic.question, facet: topic.facetLabel, evidence: evidence.map((e) => `${e.id} ${e.lawName} ${e.article}`) });

  // 2. 원고 작성 → 검증 → 수정
  const relatedPosts = livePosts
    .map((p) => ({ p, s: similarity(topic.question, `${p.title} ${p.description}`) + (p.category === topic.category ? 0.1 : 0) }))
    .sort((a, b) => b.s - a.s)
    .slice(0, 4)
    .map((x) => x.p);
  const writer = createWriter(env, { topic, evidence, relatedPosts, recentTitles: files.slice(0, 15).map((p) => p.title), checkedDate });
  let draft = await writer.draft();
  const check = (d) => {
    if (CATEGORY_SLUGS.includes(topic.category)) d.category = topic.category; // 카테고리는 주제 카탈로그 기준
    const repaired = repairQuotes(d.claims, evidence);
    if (repaired) note("validation", `인용구 오타 ${repaired}건을 근거 조문 원문 문구로 바로잡음`);
    const problems = validateDraft(d, { evidence, laws });
    for (const p of files) {
      const s = similarity(d.title, p.title);
      if (s >= 0.8) problems.push({ kind: "format", detail: `제목이 기존 글 「${p.title}」과 너무 비슷합니다 (${s.toFixed(2)})` });
    }
    return problems;
  };
  let problems = check(draft);
  for (let round = 1; problems.length && round <= MAX_REVISIONS && Date.now() < deadline; round++) {
    note("validation", `원고 ${round}차 검증: 문제 ${problems.length}건 → 수정 요청`);
    draft = await writer.revise(problems, round);
    problems = check(draft);
  }
  note("validation", problems.length ? `코드 검증 미통과 ${problems.length}건` : "코드 검증 통과 (인용구·수치·조문 대조)");

  // 3. 사실 검토 (근거 조문과 원고 대조)
  if (!problems.length) {
    if (Date.now() > deadline) problems.push({ kind: "review", detail: "시간 제한으로 사실 검토를 하지 못함" });
    else {
      let issues = await reviewDraft(env, { draft, evidence, composedText: reviewText(draft) });
      if (issues.length && Date.now() < deadline) {
        note("review", `사실 검토 지적 ${issues.length}건 → 수정 요청`);
        draft = await writer.revise(issues.map((i) => ({ kind: i.type, detail: `${i.where} — ${i.detail}` })), "검토");
        problems = check(draft);
        if (!problems.length) issues = await reviewDraft(env, { draft, evidence, composedText: reviewText(draft) });
      }
      problems.push(...issues.map((i) => ({ kind: i.type, detail: `${i.where} — ${i.detail}` })));
    }
  }
  const held = problems.length > 0;
  note(held ? "hold" : "pass", held ? `보류 — ${problems.map((p) => `[${p.kind}] ${p.detail}`).join(" / ").slice(0, 500)}` : "검증·검토 통과 → 예약");

  const models = takeModelsUsed();
  const aiModel = models.length ? models.join(", ") : null;
  if (models.some((m) => m !== "EXAONE")) note("model", `대체 모델 사용: ${aiModel}${exaoneStatus() ? ` (EXAONE: ${exaoneStatus()})` : ""}`);

  // 4. 이미지 (관련 있는 사진만, 대표 1 + 본문 최대 2). 다른 글이 쓴 사진은 다시 쓰지 않는다
  const usedImageIds = usedPixabayIds(files);
  const images = [];
  const place = async (spec, role) => {
    if (!spec?.query || !spec.alt || spec.alt.length < 10) return null;
    let found;
    try {
      found = await findImage(env.PIXABAY_API_KEY, spec.query, usedImageIds);
    } catch (e) {
      note("image", `Pixabay 검색 실패(${spec.query}): ${e.message}`);
      return null;
    }
    if (!found) {
      note("image", `"${spec.query}"와 관련된 사진이 없어 넣지 않음`);
      return null;
    }
    let url = found.imageURL; // dry-run은 파일을 쓰지 않으므로 원본 주소로 미리보기만
    if (!dryRun) {
      try {
        const saved = await saveImage(found, IMAGES_DIR);
        url = saved.url;
        note("image", `${found.id}.webp 저장 (${saved.width}×${saved.height}, ${Math.round(saved.bytes / 1024)}KB)`);
      } catch (e) {
        note("image", `이미지 저장 실패(${found.id}): ${e.message} — 이미지 없이 진행`);
        return null;
      }
    }
    const img = { role, url, alt: spec.alt, source: "Pixabay", author: found.author, pageURL: found.pageURL, license: PIXABAY_LICENSE.name, licenseURL: PIXABAY_LICENSE.url, after_section: spec.after_section };
    images.push(img);
    note("image", `${role}: "${spec.query}" → pixabay ${found.id} (관련도 ${found.relevance.toFixed(2)})`);
    return img;
  };
  let hero = await place(draft.images.hero, "hero");
  for (const spec of HERO_FALLBACK[draft.category] ?? HERO_FALLBACK.default) {
    if (hero) break;
    hero = await place(spec, "hero");
  }
  if (!hero) note("image", "대표 이미지를 찾지 못함 — 이미지 없이 저장");
  for (const spec of draft.images.inline.filter((i) => i.after_section >= 0 && i.after_section < draft.sections.length)) await place(spec, "inline");

  // 5. 자매 사이트 연결 (관광농원·야영장·농지전용으로 이어지는 주제만, 1개)
  let sisterPost = null;
  if (topic.sister?.length) {
    let items = [];
    try {
      items = await fetchSisterItems();
    } catch (e) {
      note("links", `${SISTER_SITE.url}/rss.xml 조회 실패: ${e.message} — 첫 화면으로 연결`);
    }
    sisterPost = pickSisterPost(items, topic.sister);
    note("links", `자매 사이트 연결: ${sisterPost.title} (${sisterPost.url})`);
  }

  // 6. 본문 조립
  const references = buildReferences(draft, evidence);
  const allowedPaths = new Set(relatedPosts.map((p) => `/blog/${p.slug}`.normalize("NFC")));
  const { content, removedLinks } = composeMarkdown(draft, { references, checkedDate, allowedPaths, inlineImages: images.filter((i) => i.role === "inline"), sisterPost });
  if (removedLinks.length) note("links", `허용되지 않은 링크 제거: ${removedLinks.join(", ")}`);

  const slug = uniqueSlug(slugify(draft.title) || `글-${Date.now()}`, files);
  const publishAt = publishAtOf(slot);
  const post = {
    slug,
    title: draft.title,
    description: draft.description,
    category: draft.category,
    tags: draft.tags,
    publishAt,
    updatedAt: publishAt,
    thumbnail: hero?.url ?? null,
    thumbnailAlt: hero?.alt ?? null,
    images: images.map(({ after_section, ...rest }) => rest), // eslint-disable-line @typescript-eslint/no-unused-vars
    aiModel,
    topicKey: topic.key,
    checkedDate,
    scope: draft.scope,
    sources: references.map((r) => ({ title: r.title, url: r.url, effectiveDate: r.effectiveDate, articles: r.articles })),
    humanReviewed: false,
    reviewNotes: held ? problems.map((p) => ({ kind: p.kind, detail: String(p.detail).slice(0, 500) })) : [],
    runKey: slot.key,
    content,
  };
  const url = `${SITE_URL}/blog/${encodeURIComponent(slug)}`;

  if (dryRun) {
    console.log("\n──────── dry-run 결과 ────────");
    console.log(JSON.stringify({ ...post, content: undefined }, null, 2));
    console.log(`\n# ${post.title}\n\n${content}`);
    return {
      record: {},
      summary: [`- ${slot.key} (dry-run): ${held ? "⏸ 보류 판정" : "✔ 예약 가능"} — ${post.title} (주제 ${topic.key}, 모델 ${aiModel ?? "?"})`, ...(held ? problems.map((p) => `  - [${p.kind}] ${p.detail}`) : [])],
    };
  }

  // 7. 저장
  const file = writePost(post, held ? "drafts" : "posts");
  console.log(`${held ? "⏸ 보류 초안 저장" : "✔ 예약 저장"}: ${post.title} → ${file} (공개 ${publishAt})`);
  return {
    record: {
      status: held ? "held" : "scheduled",
      topicKey: topic.key,
      slug,
      file,
      url: held ? null : url,
      aiModel,
      ...(held ? { errorKind: "validation", error: problems.map((p) => `[${p.kind}] ${p.detail}`).join(" / ").slice(0, 1000) } : { errorKind: null, error: null }),
    },
    summary: [
      held ? `- ⏸ 보류 ${slot.key}: ${post.title} → \`${file}\` (아래 사유 확인 후 고쳐서 content/posts로 옮기면 공개)` : `- ✔ 예약 ${slot.key}: [${post.title}](${url}) → \`${file}\``,
      ...(held ? problems.map((p) => `  - [${p.kind}] ${p.detail}`) : []),
    ],
  };
}

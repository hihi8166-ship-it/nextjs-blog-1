// 자동 발행 스크립트 단위 테스트: npm test (node --test)
import assert from "node:assert/strict";
import { test } from "node:test";
import sharp from "sharp";
import { isPublic, parsePostFile, serializePostFile } from "../../lib/post-file.ts";
import { CATEGORIES } from "../../lib/site.ts";
import { redact } from "./common.mjs";
import { buildReferences, composeMarkdown } from "./compose.mjs";
import { normalizeDraft } from "./llm.mjs";
import { publishAtOf, usedPixabayIds } from "./generate.mjs";
import { keyExpiry } from "./health.mjs";
import { LAWS, norm, parseArticles, parseHistory, pickCurrentVersion, selectEvidence } from "./laws.mjs";
import { relevance, toWebp } from "./pixabay.mjs";
import { dueRuns, notPublishedReason } from "./publish.mjs";
import { MAX_ATTEMPTS, claimSlot, finishSlot, rowToRun, runToRow } from "./runs.mjs";
import { currentSlot, upcomingSlots } from "./slot.mjs";
import { postToRow, rowToPost } from "../../lib/db.ts";
import { uniqueSlug } from "./store.mjs";
import { TOPICS, findOverlap, rankTopics, similarity } from "./topics.mjs";
import { checkClaims, checkStructure, checkTitle, emptyTableAnswers, reservedHeadings, repairQuotes, sanitizeLinks, unsupportedLegalRefs, unsupportedNumbers, validateDraft } from "./validate.mjs";
import { checkPage, inspectHtml } from "./verify.mjs";

// ── 회차 ─────────────────────────────────────────────
test("지난 가장 최근 회차를 KST로 계산한다", () => {
  assert.equal(currentSlot(new Date("2026-12-03T00:30:00Z")).key, "2026-12-03T08:00+09:00"); // KST 09:30
  assert.equal(currentSlot(new Date("2026-12-03T14:59:00Z")).key, "2026-12-03T16:00+09:00"); // KST 23:59
  assert.equal(currentSlot(new Date("2026-12-03T15:00:00Z")).key, "2026-12-04T00:00+09:00"); // KST 자정
});

test("생성 대상 회차: 1시간 이후의 다가오는 6개 회차 (2일치)", () => {
  // KST 10:30 실행 → 오늘 16:00부터 모레 08:00까지
  const keys = upcomingSlots(new Date("2026-12-03T01:30:00Z")).map((s) => s.key);
  assert.deepEqual(keys, [
    "2026-12-03T16:00+09:00", "2026-12-04T00:00+09:00", "2026-12-04T08:00+09:00",
    "2026-12-04T16:00+09:00", "2026-12-05T00:00+09:00", "2026-12-05T08:00+09:00",
  ]);
  // KST 15:30 → 16:00은 1시간 안이라 제외
  assert.equal(upcomingSlots(new Date("2026-12-03T06:30:00Z"))[0].key, "2026-12-04T00:00+09:00");
});

test("publishAt은 한국 시간 오프셋을 붙인 회차 시각이다", () => {
  const slot = upcomingSlots(new Date("2026-12-03T01:30:00Z"))[0];
  assert.equal(publishAtOf(slot), "2026-12-03T16:00:00+09:00");
  assert.equal(new Date(publishAtOf(slot)).toISOString(), slot.at.toISOString());
});

// ── 회차 기록 (runs 표) ───────────────────────
test("끝난 회차는 건너뛰고, 실패 회차는 재시도하되 한도를 넘으면 멈춘다", () => {
  const slot = upcomingSlots(new Date("2026-12-03T01:30:00Z"))[0];
  const data = { runs: {} };
  assert.deepEqual(claimSlot(data, slot, { trigger: "test" }), { claimed: true, attempt: 1 });
  finishSlot(data, slot.key, { status: "scheduled", slug: "a" });
  assert.equal(claimSlot(data, slot, { trigger: "test" }).claimed, false);

  const failed = { runs: { [slot.key]: { slotAt: slot.at.toISOString(), status: "failed", attempts: 1 } } };
  assert.deepEqual(claimSlot(failed, slot, { trigger: "test" }), { claimed: true, attempt: 2 });
  failed.runs[slot.key] = { ...failed.runs[slot.key], status: "failed", attempts: MAX_ATTEMPTS };
  assert.match(claimSlot(failed, slot, { trigger: "test" }).reason, /재시도 한도/);
});

test("회차 기록을 DB 행으로 바꿨다 되돌려도 값이 그대로다", () => {
  const run = { slotAt: "2026-12-03T07:00:00Z", status: "scheduled", attempts: 2, slug: "a", notes: [{ type: "pass", detail: "통과" }], publishStatus: "published" };
  const row = runToRow("2026-12-03T16:00+09:00", run);
  assert.equal(row.run_key, "2026-12-03T16:00+09:00");
  assert.equal(row.slot_at, run.slotAt);
  const back = rowToRun(row);
  for (const [k, v] of Object.entries(run)) assert.deepEqual(back[k], v);
});

// ── 글 파일 ─────────────────────────────────────────
const samplePost = (over = {}) => ({
  slug: "농어촌민박-신고-요건",
  title: "농어촌민박 신고 요건: 거주 기간과 주택 소유",
  description: "요약",
  category: "농어촌민박-신고",
  tags: ["농어촌민박"],
  publishAt: "2026-12-04T08:00:00+09:00",
  updatedAt: "2026-12-04T08:00:00+09:00",
  thumbnail: "/images/pixabay/123.webp",
  thumbnailAlt: "시골 마을의 단독주택",
  images: [{ role: "hero", url: "/images/pixabay/123.webp", alt: "시골 마을의 단독주택", source: "Pixabay", pageURL: "https://pixabay.com/photos/house-123/" }],
  aiModel: "nvidia/nemotron-3-ultra-550b-a55b",
  topicKey: "minbak-who-can-report",
  checkedDate: "2026-12-03",
  scope: "전국 공통 법령 기준",
  sources: [{ title: "농어촌정비법", url: "https://www.law.go.kr/LSW/lsInfoP.do?lsiSeq=1&efYd=20260911", effectiveDate: "2026-09-11", articles: ["제86조(농어촌민박사업자의 신고)"] }],
  humanReviewed: false,
  reviewNotes: [],
  runKey: "2026-12-04T08:00+09:00",
  content: "## 본문\n\n내용",
  ...over,
});

test("글 파일을 저장하고 다시 읽으면 값이 그대로다 (날짜는 문자열 유지)", () => {
  const post = samplePost();
  const raw = serializePostFile(post);
  assert.match(raw, /publishAt: "2026-12-04T08:00:00\+09:00"/);
  assert.match(raw, /checkedDate: "2026-12-03"/);
  const back = parsePostFile(post.slug, raw);
  assert.deepEqual(back, post);
});

test("publishAt 전에는 공개되지 않는다", () => {
  const post = samplePost();
  assert.equal(isPublic(post, new Date("2026-12-03T22:59:59Z").getTime()), false);
  assert.equal(isPublic(post, new Date("2026-12-03T23:00:00Z").getTime()), true);
});

test("글을 DB 행으로 바꿨다 되돌려도 값이 그대로고, UTC 시각은 한국 시각으로 읽는다", () => {
  const post = samplePost();
  const row = postToRow(post, "held");
  assert.deepEqual(rowToPost({ ...row, publish_at: "2026-12-03T23:00:00+00:00" }), { ...post, status: "held" });
});

test("slug가 겹치지 않게 한다", () => {
  const posts = [samplePost({ slug: "보류-글" })];
  assert.equal(uniqueSlug("보류-글", posts), "보류-글-2");
  assert.equal(uniqueSlug("새-글", posts), "새-글");
});

// ── 주제 카탈로그 ───────────────────────────────────
test("주제는 30개 이상, key는 중복 없고 카테고리·법령 key가 모두 유효하다", () => {
  assert.ok(TOPICS.length >= 30, `주제 ${TOPICS.length}개`);
  assert.equal(new Set(TOPICS.map((t) => t.key)).size, TOPICS.length);
  const cats = new Set(CATEGORIES.map((c) => c.slug));
  for (const t of TOPICS) {
    assert.ok(cats.has(t.category), `${t.key}: 카테고리 ${t.category}`);
    for (const k of t.laws) assert.ok(LAWS[k], `${t.key}: 법령 key ${k}`);
    assert.ok(t.must.length > 0, `${t.key}: must 없음`);
  }
});

test("이미 쓴 주제(보류 초안 포함)는 후보에서 빠지고 최근 유형은 뒤로 간다", () => {
  const posts = [{ topicKey: "minbak-who-can-report", title: "a" }, { topicKey: "nongmak-standard", title: "b" }];
  const ranked = rankTopics(posts, 42);
  assert.ok(!ranked.some((t) => t.key === "minbak-who-can-report" || t.key === "nongmak-standard"));
  const firstFacet = TOPICS.find((t) => t.key === "minbak-who-can-report").facet;
  assert.notEqual(ranked[0].facet, firstFacet);
});

test("검색 수요가 큰 주제(popular)를 먼저 고른다", () => {
  for (const seed of [1, 7, 42, 999, 123456]) {
    const top5 = rankTopics([], seed).slice(0, 5);
    assert.ok(top5.every((t) => (t.popular ?? 0) >= 2), `seed ${seed}: ${top5.map((t) => t.key).join(", ")}`);
  }
  assert.ok(TOPICS.filter((t) => (t.popular ?? 0) >= 2).length >= 20);
});

test("같은 주제 key나 비슷한 제목의 글을 겹침으로 찾는다", () => {
  const topic = TOPICS.find((t) => t.key === "minbak-report-documents");
  assert.equal(findOverlap(topic, [{ topicKey: topic.key, title: "x" }]).score, 1);
  assert.ok(findOverlap(topic, [{ title: "농어촌민박 신고에 필요한 서류는 무엇인가요", description: "" }]));
  assert.equal(findOverlap(topic, [{ title: "농막 연면적 기준", description: "" }]), null);
  assert.equal(similarity("농막 설치 기준", "농막 설치 기준"), 1);
});

// ── 법령 ───────────────────────────────────────────
test("조문을 번호·제목·본문으로 나누고 부칙은 제외한다", () => {
  const html = `<div>제86조(농어촌민박사업자의 신고) ① 농어촌민박사업을 경영하려는 자는 신고하여야 한다.</div>
<div>제86조의2(농어촌민박사업자의 준수사항) 농어촌민박사업자는 다음 사항을 지켜야 한다.</div>
<div id="arDivArea">제1조(시행일) 이 법은 공포한 날부터 시행한다.</div>`;
  const arts = parseArticles(html);
  assert.deepEqual(arts.map((a) => a.no), ["제86조", "제86조의2"]);
  assert.equal(arts[0].title, "농어촌민박사업자의 신고");
});

test("연혁에서 오늘 시행 중인 판을 고른다 (시행 예정 판 제외)", () => {
  const hist = parseHistory("('300', '20261201', '1', '20270101', 'N', '0') ('200', '20260901', '1', '20260911', 'Y', '0')");
  assert.equal(pickCurrentVersion(hist, "20261203").lsiSeq, "200");
});

test("must 단어가 든 조문만 근거로 고른다", () => {
  const law = { key: "rural", name: "농어촌정비법", url: "u", effectiveDate: "2026-09-11", articles: [
    { no: "제86조", title: "농어촌민박사업자의 신고", text: "농어촌민박사업을 경영하려는 자" },
    { no: "제83조", title: "관광농원의 개발", text: "관광농원" },
  ] };
  const ev = selectEvidence([law], { must: ["농어촌민박"], boost: [] });
  assert.deepEqual(ev.map((e) => e.article), ["제86조"]);
  assert.equal(ev[0].id, "E1");
});

test("norm은 공백·가운뎃점·천 단위 쉼표 차이를 무시한다", () => {
  assert.equal(norm("시장ㆍ군수 1,000 제곱미터"), norm("시장·군수 1000제곱미터"));
});

// ── 원고 검증 ───────────────────────────────────────
const evidence = [
  { id: "E1", lawName: "농지법 시행규칙", article: "제3조의2", articleTitle: "농막 등의 범위", effectiveDate: "2026-09-22", lawUrl: "https://www.law.go.kr/x", fullText: "농막: 농작업에 직접 필요한 농자재 및 농기계 보관, 수확 농산물 간이 처리 또는 농작업 중 일시 휴식을 위하여 설치하는 시설(연면적 합계가 20제곱미터 이하이고, 주거 목적이 아닌 경우로 한정한다)" },
  { id: "E2", lawName: "농지법 시행규칙", article: "제3조의4", articleTitle: "농촌체류형 쉼터", effectiveDate: "2026-09-22", lawUrl: "https://www.law.go.kr/x", fullText: "농촌체류형 쉼터의 연면적은 33제곱미터 이하일 것" },
  { id: "E3", lawName: "건축법", article: "제20조", articleTitle: "가설건축물", effectiveDate: "2026-11-12", lawUrl: "https://www.law.go.kr/y", fullText: "가설건축물을 축조하려는 자는 특별자치시장ㆍ특별자치도지사 또는 시장ㆍ군수ㆍ구청장에게 신고한 후 착공하여야 한다" },
];
const laws = [
  { key: "farmlandRule", name: "농지법 시행규칙", articles: [{ no: "제3조의2" }, { no: "제3조의4" }] },
  { key: "building", name: "건축법", articles: [{ no: "제20조" }] },
];

test("과장 표현·키워드 반복 제목을 거른다", () => {
  assert.ok(checkTitle("농막 설치 총정리 꿀팁").length > 0);
  assert.ok(checkTitle("농막 농막 농막 신고 허가 쉼터 기준").length > 0);
  assert.deepEqual(checkTitle("농막과 농촌체류형 쉼터, 면적 기준은 어떻게 다른가"), []);
});

test("근거 조문에 없는 수치·조문·법령명을 찾아낸다", () => {
  assert.deepEqual(unsupportedNumbers("농막은 20제곱미터 이하, 쉼터는 33㎡ 이하", evidence), []);
  assert.deepEqual(unsupportedNumbers("쉼터는 50㎡까지", evidence), ["50㎡"]);
  assert.equal(unsupportedLegalRefs("「건축법」 제20조에 따라", evidence, laws).length, 0);
  assert.ok(unsupportedLegalRefs("「건축법」 제99조에 따라", evidence, laws).length > 0);
  assert.ok(unsupportedLegalRefs("「주택법」에 따라", evidence, laws).length > 0);
});

test("인용구가 원문과 다르면 conflict, 한두 글자 오타는 원문으로 바로잡는다", () => {
  const claims = [
    { text: "a", evidence: "E1", quote: "주거 목적이 아닌 경우로 한정한다" },
    { text: "b", evidence: "E2", quote: "연면적은 33제곱미터 이하일 겻" },
    { text: "c", evidence: "E3", quote: "허가를 받아야 한다는 내용입니다" },
  ];
  assert.equal(repairQuotes(claims, evidence), 1);
  const problems = checkClaims(claims, evidence);
  assert.deepEqual(problems.map((p) => p.kind), ["conflict"]);
});

const goodDraft = () => ({
  title: "농막과 농촌체류형 쉼터, 면적 기준은 어떻게 다른가",
  description: "농지에 두는 농막과 농촌체류형 쉼터의 연면적 기준과 용도 차이를 현행 농지법 시행규칙 원문으로 정리했습니다. 설치 전 축조신고도 함께 확인하세요.",
  category: "법령-정리",
  tags: ["농막", "농촌체류형 쉼터"],
  scope: "전국 공통 법령 기준, 시·군 조례와 운영지침은 별도 확인",
  intro: "농막과 농촌체류형 쉼터는 모두 농지에 두는 작은 시설이지만 용도와 면적 기준이 다릅니다. 이 글은 두 시설의 면적 기준과 신고 절차를 현행 법령 원문으로 비교합니다.",
  sections: [
    { heading: "농막의 면적과 용도", body: "농막은 농자재 보관이나 농작업 중 일시 휴식을 위한 시설로, 연면적 합계가 20제곱미터 이하이고 주거 목적이 아닌 경우로 한정됩니다. 잠을 자며 거주하는 용도로 쓰면 기준에 맞지 않습니다." },
    { heading: "농촌체류형 쉼터의 면적", body: "농촌체류형 쉼터는 연면적이 33제곱미터 이하여야 합니다. 「건축법」 제20조에 따라 가설건축물로 신고한 뒤 착공해야 하므로, 설치 전에 시·군·구청에 축조신고 절차를 확인하세요." },
  ],
  conclusion: { heading: "정리", body: "농막은 20제곱미터 이하이고 주거 목적이 아니어야 하며, 쉼터는 33제곱미터 이하입니다. 설치 전 관할 시·군·구청에 신고 절차를 확인하세요." },
  to_confirm: ["해당 필지의 용도지역과 설치 제한 여부"],
  claims: [
    { text: "농막 면적", evidence: "E1", quote: "연면적 합계가 20제곱미터 이하이고" },
    { text: "쉼터 면적", evidence: "E2", quote: "연면적은 33제곱미터 이하일 것" },
    { text: "축조신고", evidence: "E3", quote: "신고한 후 착공하여야 한다" },
  ],
  images: { hero: null, inline: [] },
});

test("근거와 맞는 원고는 통과하고, 근거 없는 수치·작성자 이력·내부 필드 이름은 문제로 잡는다", () => {
  assert.deepEqual(validateDraft(goodDraft(), { evidence, laws }), []);
  const bad = goodDraft();
  bad.sections[0].body += " 제가 직접 상담해 보니 보통 50㎡까지 됩니다. to_confirm 참고.";
  const kinds = validateDraft(bad, { evidence, laws }).map((p) => p.kind);
  assert.ok(kinds.includes("unsupported"));
  assert.ok(kinds.includes("format"));
});

test("링크: 허용한 내부 글·go.kr만 남기고 다른 사이트 링크(블로그·다른 운영 사이트 포함)는 뺀다", () => {
  const md = "[a](/blog/허용) [b](/blog/없는글) [c](https://www.law.go.kr/x) [d](https://example.com) [e](https://blog.naver.com/bsgbusiness/1) [f](https://www.aiden.co.im/blog/x)";
  const { markdown, removed } = sanitizeLinks(md, new Set(["/blog/허용"]));
  assert.match(markdown, /\[a\]\(\/blog\/%ED/);
  assert.match(markdown, /\[c\]\(https:\/\/www\.law\.go\.kr\/x\)/);
  assert.doesNotMatch(markdown, /naver|aiden/);
  assert.deepEqual(removed, ["/blog/없는글", "https://example.com", "https://blog.naver.com/bsgbusiness/1", "https://www.aiden.co.im/blog/x"]);
});

test("본문에 확인일·범위·법령 링크·물어볼 것이 들어가고, 다른 사이트 링크는 빠진다", () => {
  const d = goodDraft();
  const references = buildReferences(d, evidence);
  assert.equal(references.length, 2); // 농지법 시행규칙(2개 조문) + 건축법
  const { content } = composeMarkdown(d, { references, checkedDate: "2026-12-03", allowedPaths: new Set() });
  assert.match(content, /## 신청 전에 관청에 물어볼 것/);
  assert.match(content, /## 참고한 법령/);
  assert.match(content, /- \[ \] 해당 필지/);
  assert.match(content, /법령 원문 확인: 2026-12-03/);
  assert.match(content, /\[「농지법 시행규칙」\]\(https:\/\/www\.law\.go\.kr\/x\) 제3조의2\(농막 등의 범위\), 제3조의4/);
  assert.doesNotMatch(content, /함께 보면 좋은 글/);
});

test("모델 응답을 정규화한다 (## 소제목은 ###로 낮춤)", () => {
  const d = normalizeDraft({ title: " 제목 ", sections: [{ heading: "## 소제목", body: "## 큰 제목\n본문" }], tags: ["#농막"] });
  assert.equal(d.title, "제목");
  assert.equal(d.sections[0].heading, "소제목");
  assert.match(d.sections[0].body, /^### 큰 제목/);
  assert.deepEqual(d.tags, ["농막"]);
});

// ── 이미지 ─────────────────────────────────────────
test("검색어 단어가 태그에 없으면 관련도가 낮다", () => {
  assert.equal(relevance("farm shed field", "farm, shed, field, rural"), 1);
  assert.ok(relevance("farm shed field", "city, night, building") < 0.5);
});

test("가장자리를 잘라 가공한 가로 1600px 이하 WebP로 바꾼다", async () => {
  const png = await sharp({ create: { width: 3000, height: 1500, channels: 3, background: "#4a7" } }).png().toBuffer();
  const out = await toWebp(png, 123);
  assert.equal(out.width, 1600);
  assert.equal(out.height, 800); // 비율은 유지
  const meta = await sharp(out.buffer).metadata();
  assert.equal(meta.format, "webp");
  assert.equal(meta.exif, undefined); // 메타데이터 제거
  const small = await toWebp(await sharp({ create: { width: 800, height: 400, channels: 3, background: "#000" } }).png().toBuffer(), 1);
  assert.ok(small.width < 800 && small.width >= 740); // 작은 사진은 키우지 않고 가장자리만 잘린다
});

test("다른 글이 쓴 Pixabay 사진 id를 모은다", () => {
  const ids = usedPixabayIds([samplePost(), { thumbnail: null, images: [{ url: "/images/pixabay/456.webp" }, { url: "https://cdn.example/x.jpg", pageURL: "https://pixabay.com/photos/farm-789/" }] }]);
  assert.deepEqual([...ids].sort(), ["123", "456", "789"]);
});

// ── 공개 확인 ─────────────────────────────────────
test("공개 확인 대상과 공개되지 않은 사유를 구분한다", () => {
  const now = new Date("2026-12-04T00:10:00Z");
  const runs = {
    a: { slotAt: "2026-12-03T23:00:00Z", status: "scheduled" },
    b: { slotAt: "2026-12-03T23:00:00Z", status: "scheduled", publishStatus: "published" },
    c: { slotAt: "2026-12-04T07:00:00Z", status: "scheduled" },
    d: { slotAt: "2026-11-01T00:00:00Z", status: "scheduled" },
  };
  assert.deepEqual(dueRuns(runs, now).map((r) => r.key), ["a"]);
  assert.equal(notPublishedReason({ status: "scheduled" }, { status: "scheduled" }), null);
  assert.match(notPublishedReason({ status: "held" }, { status: "held" }), /보류/);
  assert.match(notPublishedReason({ status: "failed", errorKind: "api" }, undefined), /생성 실패/);
});

test("공개 페이지의 title·description·canonical·H1·구조화 데이터를 대조한다", () => {
  const post = { title: "농막 기준", description: "요약 문장" };
  const url = "https://choinseo.site/blog/%EB%86%8D%EB%A7%89";
  const html = `<title>농막 기준 | 농막·민박 허가노트</title><meta name="description" content="요약 문장"/><link rel="canonical" href="${url}"/>
<h1>농막 기준</h1><script type="application/ld+json">${JSON.stringify({ "@type": "BlogPosting", headline: "농막 기준", description: "요약 문장", url })}</script>`;
  assert.deepEqual(checkPage(inspectHtml(html), post, url), []);
  assert.ok(checkPage(inspectHtml(html.replace("<h1>농막 기준</h1>", "")), post, url).length > 0);
});

test("소제목 번호가 빠지거나 없는 섹션을 가리키면 잡는다", () => {
  const sec = (heading, body = "본문") => ({ heading, body });
  assert.deepEqual(checkStructure([sec("1. 대상"), sec("2. 절차", "위 1개 섹션 참고"), sec("자주 묻는 질문")]), []);
  assert.deepEqual(checkStructure([sec("대상"), sec("절차")]), []);
  const bad = checkStructure([sec("자주 묻는 질문", "몇 일 걸리나요"), sec("5. 준비물", "위 4개 섹션의 질문")]);
  assert.equal(bad.length, 3);
});

test("요약표에서 답 없이 \"관할 기관 확인\"만 쓴 칸을 걸러낸다", () => {
  const table = (a) => `| 궁금한 점 | 짧은 답 |\n| --- | --- |\n| 1만㎡면 되나요? | 미만이어야 합니다. |\n| 다른 구역은요? | ${a} |`;
  assert.equal(emptyTableAnswers(table("관할 기관 확인")).length, 1);
  assert.equal(emptyTableAnswers(table("관할 시·군에 확인 필요")).length, 1);
  assert.deepEqual(emptyTableAnswers(table("법령에 정함이 없어 시·군에 확인합니다")), []);
  assert.deepEqual(emptyTableAnswers(table("허용 시설입니다. 다른 인허가는 관할 기관 확인")), []);
});

test("본문에 자동 섹션 이름(관청 확인·참고 법령)을 소제목으로 쓰면 걸러낸다", () => {
  assert.equal(reservedHeadings(["도로 확인"], "본문\n\n### 신청 전에 관청에 물어볼 것\n\n- [ ] 항목").length, 1);
  assert.equal(reservedHeadings(["참고한 법령"], "").length, 1);
  assert.equal(reservedHeadings(["도로 확인"], "**신청 전에 관청에 물어볼 것**").length, 1);
  assert.deepEqual(reservedHeadings(["도로 확인"], "아래 신청 전에 관청에 물어볼 것 목록을 참고하세요"), []);
});

// ── 기타 ───────────────────────────────────────────
test("API 키 만료일까지 남은 날을 한국 날짜로 센다", () => {
  assert.deepEqual(keyExpiry("2026-12-30", new Date("2026-12-03T15:30:00Z")), { date: "2026-12-30", daysLeft: 26 }); // KST 12-04 00:30
  assert.equal(keyExpiry("12/30"), null);
});

test("비밀 값은 로그에서 가린다", () => {
  const out = redact("key=abcdefghijklmn token sk-SECRETVALUE123 Bearer abc.def-ghijklmnop", { OPENAI_API_KEY: "sk-SECRETVALUE123" });
  assert.equal(out.includes("SECRETVALUE"), false);
  assert.equal(out.includes("abcdefghijklmn"), false);
  assert.equal(out.includes("ghijklmnop"), false);
});

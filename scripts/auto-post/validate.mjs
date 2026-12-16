// 원고 검증 (AI 응답과 별개로 코드에서 직접 확인)
// 문제마다 kind를 붙인다.
//   format    : 구조·분량·제목 규칙 위반 → 수정 요청 대상
//   unsupported: 근거 조문에서 확인되지 않는 수치·조문·법령 → 수정 요청, 끝내 남으면 보류
//   conflict  : 인용구가 근거 조문 원문과 다름 → 수정 요청, 끝내 남으면 보류

import { norm } from "./laws.mjs";

import { CATEGORIES } from "../../lib/site.ts";

export const CATEGORY_SLUGS = CATEGORIES.map((c) => c.slug);

const HYPE = /(총정리|완벽|무조건|100%|대박|꿀팁|필독|최고의|끝판왕|한 번에 끝|모든 것|충격|반드시 알아야|이것만)/;
const PERSONA = /(기자\s*(출신|경력|생활)|\d+\s*년\s*차|30대|40대|20대|여성\s*필자|남성\s*필자|제가\s*(직접\s*)?(취재|상담|겪)|필자(는|가))/;

const len = (s) => String(s ?? "").trim().length;

/** 본문 전체(서론·본론·결론) 문자열 */
export function bodyText(d) {
  return [d.intro, ...d.sections.map((s) => `${s.heading}\n${s.body}`), `${d.conclusion.heading}\n${d.conclusion.body}`].join("\n\n");
}

/** 제목 규칙: 길이, 과장 표현, 같은 단어 3번 이상 반복 금지 */
export function checkTitle(title) {
  const problems = [];
  const n = len(title);
  if (n < 12 || n > 60) problems.push(`제목 길이 ${n}자 → 12~60자`);
  if (HYPE.test(title)) problems.push(`제목에 과장 표현(${title.match(HYPE)[0]})을 쓰지 마세요`);
  const words = title.replace(/[^0-9a-zA-Z가-힣\s]/g, " ").split(/\s+/).filter((w) => w.length >= 2);
  const counts = new Map();
  for (const w of words) counts.set(w, (counts.get(w) ?? 0) + 1);
  for (const [w, c] of counts) if (c >= 3) problems.push(`제목에 "${w}"를 ${c}번 반복했습니다`);
  const kwRepeat = (title.match(/농어촌민박|민박|농막|농촌체류형|쉼터|농지|창고|가설건축물|신고|허가/g) ?? []).length;
  if (kwRepeat >= 4) problems.push("제목에 키워드를 반복 나열하지 마세요");
  return problems;
}

// 수치 + 단위 (근거 조문에서 확인해야 하는 값)
const NUM_RE = /(\d[\d,]*(?:\.\d+)?)\s*(제곱미터|㎡|m²|헥타르|ha|퍼센트|%|일 이내|일|개월|년|만\s?원|억\s?원|원|명|개소|동|층|미터|m|킬로미터|km)(?![a-zA-Z])/g;
const UNIT_ALIASES = { "㎡": ["㎡", "제곱미터", "m²"], "제곱미터": ["㎡", "제곱미터", "m²"], "m²": ["㎡", "제곱미터", "m²"], "%": ["%", "퍼센트", "분의"], "퍼센트": ["%", "퍼센트"], ha: ["ha", "헥타르"], 헥타르: ["ha", "헥타르"] };

/** 본문의 수치 중 근거 조문에서 확인되지 않는 것 */
export function unsupportedNumbers(text, evidence) {
  const corpus = norm(evidence.map((e) => e.fullText).join(" "));
  const missing = [];
  for (const m of text.matchAll(NUM_RE)) {
    const num = m[1].replace(/,/g, "");
    const unit = m[2].replace(/\s/g, "");
    if (unit === "년" && /^(19|20)\d{2}$/.test(num)) continue; // 연도 표기는 별도 확인 (조문에 있으면 통과)
    if (unit === "원" && Number(num) < 10) continue; // "제2원칙" 같은 표현을 금액으로 오인하지 않는다
    const units = UNIT_ALIASES[unit] ?? [unit.replace("일이내", "일")];
    const ok = units.some((u) => corpus.includes(norm(`${num}${u}`))) || corpus.includes(norm(`${num}${unit}`));
    if (!ok) missing.push(`${m[1]}${m[2]}`);
  }
  return [...new Set(missing)];
}

/** 본문의 「법령명」과 조문 번호가 근거에서 확인되는지 */
export function unsupportedLegalRefs(text, evidence, laws) {
  const problems = [];
  const lawNames = new Set(laws.map((l) => norm(l.name)));
  const evidenceText = norm(evidence.map((e) => e.fullText).join(" "));
  for (const m of text.matchAll(/「([^」]{2,40})」\s*(제\d+조(?:의\d+)?)?/g)) {
    const name = norm(m[1]);
    const law = laws.find((l) => norm(l.name) === name);
    if (!law && !lawNames.has(name) && !evidenceText.includes(name)) {
      problems.push(`「${m[1]}」: 근거 자료에 없는 법령명`);
      continue;
    }
    if (m[2] && law && !law.articles.some((a) => a.no === m[2])) problems.push(`「${m[1]}」 ${m[2]}: 해당 조문이 없습니다`);
    if (m[2] && !law && !evidenceText.includes(norm(`${m[1]}${m[2]}`))) problems.push(`「${m[1]}」 ${m[2]}: 근거 자료에서 확인되지 않습니다`);
  }
  // 법령명 없이 쓴 조문 번호는 근거 조문 번호와 일치해야 한다
  const cited = new Set(evidence.map((e) => e.article));
  for (const m of text.matchAll(/(?<![」\d])\s(제\d+조(?:의\d+)?)/g)) {
    if (!cited.has(m[1]) && !evidenceText.includes(norm(m[1]))) problems.push(`${m[1]}: 근거 조문에서 확인되지 않습니다`);
  }
  return [...new Set(problems)];
}

function editDistance(a, b) {
  const dp = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = dp[j];
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return dp[b.length];
}

/**
 * 인용구 오타 바로잡기: 인용구가 근거 조문 원문의 한 구절과 85% 이상 같으면(글자 한두 개 누락·오타)
 * 그 구절을 원문 그대로 가져와 인용구를 교체한다. 내용이 다른 인용구는 건드리지 않는다(검증에서 conflict).
 * 반환: 바로잡은 건수
 */
export function repairQuotes(claims, evidence) {
  const byId = new Map(evidence.map((e) => [e.id, e]));
  let fixed = 0;
  for (const c of claims ?? []) {
    const ev = byId.get(String(c?.evidence ?? "").trim());
    const q = norm(c?.quote);
    if (!ev || q.length < 8) continue;
    const full = norm(ev.fullText);
    if (full.includes(q)) continue;
    let best = { d: Infinity, start: -1, len: 0 };
    for (const len of [q.length - 2, q.length - 1, q.length, q.length + 1, q.length + 2]) {
      if (len < 8) continue;
      for (let i = 0; i + len <= full.length; i++) {
        const d = editDistance(q, full.slice(i, i + len));
        if (d < best.d) best = { d, start: i, len };
      }
    }
    if (best.start >= 0 && best.d / q.length <= 0.15) {
      c.quote = full.slice(best.start, best.start + best.len); // 원문(공백 제거형) 그대로
      fixed++;
    }
  }
  return fixed;
}

/** claims: 각 주장의 인용구가 지정한 근거 조문 원문에 그대로 있는지 */
export function checkClaims(claims, evidence) {
  const problems = [];
  if (!Array.isArray(claims) || claims.length < 3) problems.push({ kind: "unsupported", detail: `근거를 단 사실 주장(claims)이 ${claims?.length ?? 0}개입니다. 3개 이상 필요합니다` });
  const byId = new Map(evidence.map((e) => [e.id, e]));
  for (const [i, c] of (claims ?? []).entries()) {
    const ev = byId.get(String(c?.evidence ?? "").trim());
    if (!ev) {
      problems.push({ kind: "unsupported", detail: `claims[${i}] 근거 id(${c?.evidence})가 근거 자료 목록에 없습니다` });
      continue;
    }
    const quote = norm(c.quote);
    if (quote.length < 8) problems.push({ kind: "unsupported", detail: `claims[${i}] 인용구가 너무 짧습니다 (원문 구절을 8자 이상 그대로 옮기세요)` });
    else if (!norm(ev.fullText).includes(quote)) problems.push({ kind: "conflict", detail: `claims[${i}] 인용구가 ${ev.lawName} ${ev.article} 원문과 다릅니다: "${String(c.quote).slice(0, 60)}"` });
  }
  return problems;
}

/**
 * 참고 자료(운영자 블로그) 문장을 그대로 옮겼는지: 공백을 뺀 연속 25자 이상이 겹치면 복제로 본다.
 * 반환: 겹친 구절 목록 (최대 5개)
 */
export function copiedPhrases(text, refTexts, size = 25, allowedTexts = []) {
  const squash = (s) => String(s ?? "").replace(/\s+/g, "");
  // 법령 원문 구절은 블로그도 인용하므로 복제로 보지 않는다
  const allowed = allowedTexts.map(squash).join("|");
  const windows = new Set();
  for (const r of refTexts) {
    const t = squash(r);
    for (let i = 0; i + size <= t.length; i++) {
      const w = t.slice(i, i + size);
      if (!allowed.includes(w)) windows.add(w);
    }
  }
  const body = squash(text);
  const found = [];
  for (let i = 0; i + size <= body.length && found.length < 5; i++) {
    const w = body.slice(i, i + size);
    if (windows.has(w)) {
      found.push(w);
      i += size; // 같은 구절을 여러 번 세지 않는다
    }
  }
  return found;
}


/** 내부 링크: 제공한 기존 글 경로만 허용. 외부 링크는 공공기관(go.kr)만 허용 (다른 사이트로 가는 링크는 넣지 않는다) */
export function sanitizeLinks(markdown, allowedPaths) {
  const removed = [];
  const out = markdown.replace(/(?<!!)\[([^\]]+)\]\(([^)\s]+)\)/g, (all, text, href) => {
    if (href.startsWith("/blog/")) {
      let decoded = href;
      try {
        decoded = decodeURIComponent(href);
      } catch {
        // 그대로 비교
      }
      if (allowedPaths.has(decoded.normalize("NFC"))) return `[${text}](${encodeURI(decoded)})`;
      removed.push(href);
      return text;
    }
    if (/^https:\/\/([a-z0-9-]+\.)*go\.kr(\/|$)/i.test(href)) return all;
    removed.push(href);
    return text;
  });
  return { markdown: out, removed };
}

/** 구성 오류: 소제목 번호가 1부터 이어지는지, 본문이 없는 섹션을 가리키지 않는지, 자주 틀리는 맞춤법. 반환: 문제 설명 목록 */
export function checkStructure(sections) {
  const problems = [];
  const numbers = sections.map((s) => s.heading.match(/^(\d{1,2})\s*[.)]/)?.[1]).filter(Boolean).map(Number);
  if (numbers.some((n, i) => n !== i + 1)) problems.push(`소제목 번호가 1번부터 차례로 이어지지 않습니다 (현재 ${numbers.join(", ")}). 빠진 소주제를 채우거나 번호를 고치세요`);
  sections.forEach((s, i) => {
    for (const m of s.body.matchAll(/(?:위|앞)(?:의|에서 본|에서 설명한)?\s*(\d{1,2})개\s*(?:섹션|소주제|소제목)/g)) {
      if (Number(m[1]) > i) problems.push(`"${m[0]}"이라고 썼지만 이 소주제 앞에는 ${i}개뿐입니다. 없는 내용을 가리키지 마세요`);
    }
    if (/몇 일/.test(s.body)) problems.push('"몇 일"은 "며칠"로 고치세요');
  });
  return problems;
}

/** 시스템이 글 끝에 자동으로 붙이는 섹션. 본문에 같은 이름의 소제목을 쓰면 섹션이 두 번 나온다 */
const RESERVED_HEADINGS = ["신청 전에 관청에 물어볼 것", "참고한 법령"];

/** 본문(서론·소주제·결론)에서 자동 섹션 이름을 소제목으로 쓴 곳 */
export function reservedHeadings(headings, text) {
  const norm = (t) => t.replace(/[#*\s:：]/g, "");
  const lines = [...headings, ...text.split("\n").filter((l) => /^\s*(#{2,6}\s|\*\*[^*]+\*\*\s*$)/.test(l))];
  return RESERVED_HEADINGS.filter((name) => lines.some((l) => norm(l) === norm(name))).map(
    (name) => `본문에 "${name}" 소제목을 쓰지 마세요. 이 섹션은 글 끝에 자동으로 붙습니다. 확인할 항목은 to_confirm에만 쓰세요`,
  );
}

/** "한눈에 보기" 표에서 답 없이 확인만 미룬 칸 (예: "| 질문 | 관할 기관 확인 |") */
export function emptyTableAnswers(text) {
  const rows = text.split("\n").filter((l) => /^\s*\|/.test(l) && !/^\s*\|[\s:|-]+\|\s*$/.test(l));
  return rows
    .map((l) => l.split("|").slice(1, -1).map((c) => c.trim()))
    .filter((cells) => cells.length >= 2 && /^(?:관할\s*(?:기관|관청|시·?군(?:·?구)?)(?:에|에서)?\s*확인(?:\s*필요)?|확인\s*필요|기관\s*확인)\.?$/.test(cells.at(-1)))
    .map((cells) => `표의 "${cells[0]}" 답이 "${cells.at(-1)}"뿐입니다. 근거 조문으로 답할 수 있는 만큼 쓰거나, 답할 수 없으면 그 행을 빼고 to_confirm으로 옮기세요`);
}

/** 원고 전체 검증. 반환: [{ kind, detail }] */
export function validateDraft(d, { evidence, laws }) {
  const problems = [];
  const f = (detail) => problems.push({ kind: "format", detail });
  for (const p of checkTitle(d.title)) f(p);
  if (len(d.description) < 60 || len(d.description) > 160) f(`description ${len(d.description)}자 → 60~160자`);
  if (!CATEGORY_SLUGS.includes(d.category)) f(`category는 ${CATEGORY_SLUGS.join(", ")} 중 하나`);
  if (len(d.scope) < 8) f("scope(적용 지역·범위)를 한 문장으로 쓰세요");
  if (len(d.intro) < 80) f("서론(intro)이 너무 짧습니다. 독자의 궁금증과 이 글이 답할 내용을 담으세요");
  if (d.sections.length < 2 || d.sections.length > 6) f(`본론 소주제는 2~6개 (현재 ${d.sections.length}개)`);
  d.sections.forEach((s, i) => {
    if (len(s.heading) < 4) f(`sections[${i}].heading이 비어 있습니다`);
    if (len(s.body) < 80) f(`sections[${i}].body가 너무 짧습니다`);
  });
  checkStructure(d.sections).forEach(f);
  if (len(d.conclusion.heading) < 2 || len(d.conclusion.body) < 60) f("결론(conclusion)에 핵심 요약과 다음에 확인할 사항을 쓰세요");
  if (!Array.isArray(d.to_confirm) || d.to_confirm.length < 1) f("to_confirm(관할 기관에 확인할 항목)을 1개 이상 쓰세요");

  const text = bodyText(d);
  emptyTableAnswers(text).forEach(f);
  reservedHeadings([...d.sections.map((s) => s.heading), d.conclusion.heading], text).forEach(f);
  if (PERSONA.test(text)) f(`작성자 이력처럼 보이는 표현(${text.match(PERSONA)[0]})을 쓰지 마세요`);
  if (/^#\s/m.test(text)) f("본문에 # (h1)을 쓰지 마세요. 소제목은 ### 를 쓰세요");
  const field = text.match(/\b(to_confirm|claims|evidence|after_section)\b/);
  if (field) f(`본문에 내부 필드 이름(${field[1]})을 쓰지 마세요. "신청 전에 관청에 물어볼 것"처럼 독자가 읽는 말로 쓰세요`);

  for (const n of unsupportedNumbers(text, evidence)) problems.push({ kind: "unsupported", detail: `수치 "${n}"를 근거 조문에서 찾을 수 없습니다. 근거가 없으면 빼고 to_confirm으로 옮기세요` });
  for (const r of unsupportedLegalRefs(text, evidence, laws)) problems.push({ kind: "unsupported", detail: r });
  problems.push(...checkClaims(d.claims, evidence));
  return problems;
}

/** 보류 판단: format 문제는 수정 요청으로 해결, unsupported·conflict가 남으면 공개하지 않는다 */
export function blocking(problems) {
  return problems.filter((p) => p.kind === "unsupported" || p.kind === "conflict" || p.kind === "format");
}

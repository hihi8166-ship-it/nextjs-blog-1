// 주제 선정 로직 (카탈로그 데이터는 lib/topics.ts)
import { FACETS, TOPICS } from "../../lib/topics.ts";

export { FACETS, TOPICS };

// ── 겹침 판단 ─────────────────────────────────────────
const STOP = new Set(["어떻게", "무엇인가요", "있나요", "하나요", "어떤", "필요한", "방법", "정리", "총정리", "가이드", "알아보기", "필요", "경우"]);

function tokens(text) {
  return String(text ?? "")
    .normalize("NFC")
    .replace(/[^0-9a-zA-Z가-힣\s]/g, " ")
    .split(/\s+/)
    .map((w) => w.replace(/(은|는|이|가|을|를|에|의|와|과|도|로|으로|에서|까지|부터)$/, ""))
    .filter((w) => w.length >= 2 && !STOP.has(w));
}

function bigrams(text) {
  const set = new Set();
  for (const w of tokens(text)) for (let i = 0; i < w.length - 1; i++) set.add(w.slice(i, i + 2));
  return set;
}

/** 두 문장의 검색 의도 유사도 (0~1, 글자 bigram 겹침 비율) */
export function similarity(a, b) {
  const A = bigrams(a);
  const B = bigrams(b);
  if (A.size === 0 || B.size === 0) return 0;
  let inter = 0;
  for (const x of A) if (B.has(x)) inter++;
  return inter / Math.min(A.size, B.size);
}

export const OVERLAP_THRESHOLD = 0.6;

/** 주제와 가장 많이 겹치는 기존 글 (글·보류 초안 모두) */
export function findOverlap(topic, posts) {
  let best = null;
  for (const p of posts) {
    if (p.topicKey && p.topicKey === topic.key) return { post: p, score: 1, reason: "같은 주제 key로 작성된 글이 있음" };
    const score = Math.max(similarity(topic.question, p.title), similarity(topic.question, `${p.title} ${p.description ?? ""}`) * 0.9);
    if (!best || score > best.score) best = { post: p, score, reason: "제목·요약의 검색 의도가 비슷함" };
  }
  return best && best.score >= OVERLAP_THRESHOLD ? best : null;
}

/**
 * 이번 회차 주제 후보를 우선순위대로 반환한다.
 * - 이미 쓴 주제(topicKey, 보류 초안 포함)는 제외
 * - 검색 수요가 큰 주제(popular 0~3)를 앞으로: 많은 사람이 찾는 질문부터 쓴다
 * - 최근 2편과 같은 유형(facet)·직전 글과 같은 대상(subject)은 뒤로 (같은 종류 글이 몰리지 않게)
 * posts는 최신순
 */
export function rankTopics(posts, seed = Date.now()) {
  const used = new Set(posts.map((p) => p.topicKey).filter(Boolean));
  const recent = posts.filter((p) => p.topicKey);
  const recentFacets = recent.slice(0, 2).map((p) => TOPICS.find((t) => t.key === p.topicKey)?.facet).filter(Boolean);
  const lastSubject = TOPICS.find((t) => t.key === recent[0]?.topicKey)?.subject;
  let rnd = seed % 2147483647 || 1;
  const random = () => (rnd = (rnd * 48271) % 2147483647) / 2147483647;

  return TOPICS.filter((t) => !used.has(t.key))
    .map((t) => {
      let score = random() + (t.popular ?? 0) * 1.2;
      if (recentFacets.includes(t.facet)) score -= 2;
      if (lastSubject && t.subject === lastSubject) score -= 1;
      return { topic: t, score };
    })
    .sort((a, b) => b.score - a.score)
    .map((x) => x.topic);
}

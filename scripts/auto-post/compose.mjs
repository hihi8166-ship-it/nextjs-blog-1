// 검증된 원고 → 게시글 Markdown
// 구성: 서론 → 본론(## 소주제, 필요 시 본문 이미지) → 결론 → 관할 기관에 확인할 사항 → 근거 자료

import { sanitizeLinks } from "./validate.mjs";

/** 근거 자료 목록: 원고 claims가 실제로 가리킨 조문만, 법령별로 묶는다 */
export function buildReferences(draft, evidence) {
  const used = new Set(draft.claims.map((c) => c.evidence));
  const byLaw = new Map();
  for (const e of evidence) {
    if (!used.has(e.id)) continue;
    const ref = byLaw.get(e.lawName) ?? { title: e.lawName, url: e.lawUrl, effectiveDate: e.effectiveDate, articles: [] };
    if (!ref.articles.includes(`${e.article}(${e.articleTitle})`)) ref.articles.push(`${e.article}(${e.articleTitle})`);
    byLaw.set(e.lawName, ref);
  }
  return [...byLaw.values()];
}

function imageBlock(img) {
  return `![${img.alt}](${img.url})\n\n*예시 사진 · Pixabay ${img.author} · ${img.license}*`;
}

/**
 * 반환: { content, removedLinks }
 * inlineImages: [{ after_section, url, alt, author, license }]
 */
export function composeMarkdown(draft, { references, checkedDate, allowedPaths, inlineImages = [], sisterPost = null }) {
  const blocks = [draft.intro];
  draft.sections.forEach((s, i) => {
    blocks.push(`## ${s.heading}`, s.body);
    for (const img of inlineImages.filter((im) => im.after_section === i)) blocks.push(imageBlock(img));
  });
  blocks.push(`## ${draft.conclusion.heading}`, draft.conclusion.body);
  // 관광농원·야영장·농지전용처럼 다른 사이트에서 다루는 주제로 이어질 때만 1개 연결한다
  if (sisterPost) blocks.push(`> 함께 보면 좋은 글: [${sisterPost.title}](${sisterPost.url}) — ${sisterPost.siteName}`);
  blocks.push("## 관할 기관에 확인할 사항", draft.to_confirm.map((t) => `- [ ] ${t}`).join("\n"));
  blocks.push(
    "## 근거 자료",
    [
      `자료 확인일: ${checkedDate} · 적용 범위: ${draft.scope}`,
      "",
      ...references.map((r) => `- [「${r.title}」](${r.url}) ${r.articles.join(", ")} — 국가법령정보센터, 시행 ${r.effectiveDate}`),
    ].join("\n"),
  );
  const raw = blocks.join("\n\n").replace(/\n{3,}/g, "\n\n").trim();
  const { markdown, removed } = sanitizeLinks(raw, allowedPaths);
  return { content: markdown, removedLinks: removed };
}

/** 검토(EXAONE)에 보낼 본문 텍스트 (관할 기관 확인·근거 자료 목록 제외) */
export function reviewText(draft) {
  return [draft.intro, ...draft.sections.map((s) => `## ${s.heading}\n\n${s.body}`), `## ${draft.conclusion.heading}\n\n${draft.conclusion.body}`].join("\n\n");
}

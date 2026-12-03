// 발행 후 공개 페이지 점검: 응답 상태, title, meta description, canonical, H1, 구조화 데이터, sitemap·RSS 반영

const UA = { "User-Agent": "Mozilla/5.0 (compatible; blog-auto-post-verify/1.0)" };

const unescape = (s) =>
  s.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'");

/** HTML에서 SEO 요소 추출 (테스트용으로 분리) */
export function inspectHtml(html) {
  const title = unescape(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? "").trim();
  const description = unescape(html.match(/<meta[^>]+name="description"[^>]+content="([^"]*)"/i)?.[1] ?? "");
  const canonical = html.match(/<link[^>]+rel="canonical"[^>]+href="([^"]*)"/i)?.[1] ?? "";
  const h1s = [...html.matchAll(/<h1[^>]*>([\s\S]*?)<\/h1>/gi)].map((m) => unescape(m[1].replace(/<[^>]+>/g, "")).trim());
  const jsonLd = [...html.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)].flatMap((m) => {
    try {
      return [JSON.parse(m[1])];
    } catch {
      return [];
    }
  });
  const robotsMeta = html.match(/<meta[^>]+name="robots"[^>]+content="([^"]*)"/i)?.[1] ?? "";
  return { title, description, canonical, h1s, jsonLd, robotsMeta };
}

/** 페이지 점검 결과 목록 (문제 없으면 []) */
export function checkPage(info, post, url) {
  const problems = [];
  if (!info.title.includes(post.title)) problems.push(`title 불일치: ${info.title}`);
  if (info.description !== post.description) problems.push("meta description이 저장한 요약과 다릅니다");
  if (decodeURI(info.canonical) !== decodeURI(url)) problems.push(`canonical 불일치: ${info.canonical}`);
  if (info.h1s.length !== 1 || info.h1s[0] !== post.title) problems.push(`H1 ${info.h1s.length}개 또는 제목과 다름`);
  if (/noindex/i.test(info.robotsMeta)) problems.push("robots meta에 noindex");
  const article = info.jsonLd.find((j) => j["@type"] === "BlogPosting" || j["@type"] === "Article");
  if (!article) problems.push("Article 구조화 데이터 없음");
  else {
    if (article.headline !== post.title) problems.push("구조화 데이터 headline이 제목과 다름");
    if (article.description !== post.description) problems.push("구조화 데이터 description이 요약과 다름");
    if (decodeURI(article.url ?? "") !== decodeURI(url)) problems.push("구조화 데이터 url이 canonical과 다름");
  }
  return problems;
}

async function get(url) {
  const res = await fetch(url, { headers: UA, redirect: "manual", signal: AbortSignal.timeout(30_000) });
  return { status: res.status, text: await res.text() };
}

/**
 * 공개 URL 점검. 사이트 캐시가 5분마다 갱신되므로 반영이 늦을 수 있어 최대 attempts번(intervalMs 간격) 확인한다.
 * 반환: { ok, problems }
 */
export async function verifyPublished(siteUrl, post, url, { attempts = 8, intervalMs = 60_000 } = {}) {
  let problems = [];
  for (let attempt = 1; attempt <= attempts; attempt++) {
    problems = [];
    try {
      const page = await get(url);
      if (page.status !== 200) problems.push(`글 페이지 HTTP ${page.status}`);
      else problems.push(...checkPage(inspectHtml(page.text), post, url));
      const sitemap = await get(`${siteUrl}/sitemap.xml`);
      if (sitemap.status !== 200 || !decodeURI(sitemap.text).includes(decodeURI(url))) problems.push("sitemap.xml에 아직 없음");
      const rss = await get(`${siteUrl}/rss.xml`);
      if (rss.status !== 200 || !decodeURI(rss.text).includes(decodeURI(url))) problems.push("rss.xml에 아직 없음");
    } catch (e) {
      problems.push(`점검 요청 실패: ${e.message}`);
    }
    if (problems.length === 0) return { ok: true, problems };
    if (attempt < attempts) await new Promise((r) => setTimeout(r, intervalMs));
  }
  return { ok: false, problems };
}

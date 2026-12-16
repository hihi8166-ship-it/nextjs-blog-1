// 국가법령정보센터(law.go.kr)에서 현행 법령 원문을 가져와 조문 단위로 나눈다.
//
// 국가법령정보 Open API는 등록된 서버 IP/도메인에서만 호출할 수 있어 IP가 바뀌는 GitHub Actions에서는 쓸 수 없다.
// 대신 누구나 볼 수 있는 법령 본문 페이지를 사이트와 같은 방식으로 조회한다.
//   1) https://www.law.go.kr/법령/<법령명>  → 현행 법령 일련번호(lsiSeq)와 시행일(efYd)
//   2) POST https://www.law.go.kr/LSW/lsInfoR.do → 조문 전체 HTML

const BASE = "https://www.law.go.kr";
const UA = { "User-Agent": "Mozilla/5.0 (compatible; blog-fact-check/1.0)" };

/** 공식 근거로 쓰는 법령. topic의 laws 필드에서 이 key로 참조한다. */
export const LAWS = {
  rural: { name: "농어촌정비법" },
  ruralRule: { name: "농어촌정비법 시행규칙" },
  farmland: { name: "농지법" },
  farmlandDecree: { name: "농지법 시행령" },
  farmlandRule: { name: "농지법 시행규칙" },
  building: { name: "건축법" },
  buildingDecree: { name: "건축법 시행령" },
  incomeTaxDecree: { name: "소득세법 시행령" },
  hygiene: { name: "공중위생관리법" },
  fireSafety: { name: "소방시설 설치 및 관리에 관한 법률" },
};

/** 사람이 볼 법령 링크 (항상 현행 법령으로 연결) */
export function lawUrl(name) {
  return `${BASE}/${encodeURIComponent("법령")}/${encodeURIComponent(name.replace(/\s+/g, ""))}`;
}

const decode = (s) =>
  s
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&middot;/g, "·")
    .replace(/&amp;/g, "&");

/** 공백·특수 가운뎃점 차이를 없앤 비교용 문자열 */
export function norm(s) {
  return String(s ?? "")
    .normalize("NFC")
    .replace(/[ㆍ·∙•]/g, "·")
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/(\d),(?=\d{3})/g, "$1")
    .replace(/\s+/g, "")
    .trim();
}

async function get(url, init = {}) {
  // 해외(GitHub Actions)에서 접속하면 간헐적으로 연결이 끊겨 최대 3번 시도한다
  let lastError;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(url, { ...init, headers: { ...UA, ...(init.headers ?? {}) }, signal: AbortSignal.timeout(60_000) });
      // 국가법령정보센터는 순간적으로 404를 돌려줄 때가 있어 404도 재시도한다
      if (res.status >= 500 || res.status === 404 || res.status === 429) throw new Error(`HTTP ${res.status}`);
      if (!res.ok) throw Object.assign(new Error(`HTTP ${res.status}`), { final: true });
      return await res.text();
    } catch (e) {
      lastError = e;
      if (e.final) break;
      if (attempt < 3) await new Promise((r) => setTimeout(r, 3_000 * attempt));
    }
  }
  const cause = lastError?.cause?.code ? ` (${lastError.cause.code})` : "";
  throw new Error(`${lastError?.message ?? "요청 실패"}${cause}`);
}

/** 조문 HTML → [{ no: "제83조", title: "관광농원의 개발", text }] */
export function parseArticles(html) {
  // 부칙(시행일·경과조치)은 본문과 조문 번호가 겹치므로 잘라낸다
  const arIdx = html.indexOf('id="arDivArea"');
  const main = arIdx > 0 ? html.slice(0, arIdx) : html;
  const text = decode(
    main
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/(p|div|li|tr)>/gi, "\n")
      .replace(/<[^>]+>/g, " "),
  )
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*/g, "\n");
  const re = /(?:^|\n)\s*(제\d+조(?:의\d+)?)\s*\(([^)\n]{1,60})\)/g;
  const heads = [...text.matchAll(re)];
  const articles = [];
  for (let i = 0; i < heads.length; i++) {
    const start = heads[i].index + heads[i][0].length;
    const end = i + 1 < heads.length ? heads[i + 1].index : text.length;
    const body = text.slice(start, end).replace(/\s+/g, " ").trim();
    const no = heads[i][1];
    // 목차·연혁 등에서 같은 조문 번호가 반복되면 본문이 더 긴 쪽을 쓴다
    const prev = articles.find((a) => a.no === no);
    if (prev) {
      if (body.length > prev.text.length) Object.assign(prev, { title: heads[i][2].trim(), text: body });
      continue;
    }
    articles.push({ no, title: heads[i][2].trim(), text: body });
  }
  return articles.filter((a) => a.text.length > 0);
}

/**
 * 현행 법령 원문 조회. 실패하면 오류를 던진다(호출 쪽에서 근거 확보 실패로 처리).
 * 반환: { key, name, url, lsiSeq, effectiveDate(YYYY-MM-DD), articles }
 */
/**
 * 연혁 목록 → [{ lsiSeq, efYd, current }]
 * 목록 항목: ('289913', '20260922', '21960', '20260922', 'Y', '0') = 일련번호, 공포일, 공포번호, 시행일, 현행 여부
 */
export function parseHistory(html) {
  return [...html.matchAll(/\('(\d+)',\s*'(\d{8})',\s*'(\d+)',\s*'(\d{8})',\s*'([YN])'/g)].map((m) => ({
    lsiSeq: m[1],
    efYd: m[4],
    current: m[5] === "Y",
  }));
}

/** 오늘(KST) 시행 중인 판: 현행 표시(Y)가 있으면 그것, 없으면 시행일이 오늘 이전인 가장 최근 판 */
export function pickCurrentVersion(history, todayYmd) {
  const flagged = history.find((h) => h.current && h.efYd <= todayYmd);
  if (flagged) return flagged;
  return history.filter((h) => h.efYd <= todayYmd).sort((a, b) => b.efYd.localeCompare(a.efYd))[0] ?? null;
}

const todayKst = () => new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10).replace(/-/g, "");

export async function fetchLaw(key) {
  const def = LAWS[key];
  if (!def) throw new Error(`알 수 없는 법령 key: ${key}`);
  const url = lawUrl(def.name);
  const page = await get(url);
  const pageSeq = page.match(/id="lsiSeq"\s+value="(\d+)"/)?.[1];
  const pageEf = page.match(/id="efYd"[^>]*value="(\d{8})"/)?.[1] ?? page.match(/efYd = '(\d{8})'/)?.[1];
  const lsId = page.match(/id="lsId"\s+name="lsId"\s+value="(\d+)"/)?.[1];
  const title = decode(page.match(/id="lsNm"\s+value="([^"]+)"/)?.[1] ?? "");
  if (!pageSeq || !pageEf) throw new Error(`${def.name}: 법령 정보(lsiSeq/efYd)를 찾지 못했습니다`);
  if (title && norm(title) !== norm(def.name)) throw new Error(`${def.name}: 다른 법령(${title})이 조회되었습니다`);

  // 기본 페이지가 시행 예정 판을 보여 줄 수 있으므로 연혁에서 오늘 시행 중인 판을 고른다
  const today = todayKst();
  let lsiSeq = pageSeq;
  let efYd = pageEf;
  if (lsId) {
    try {
      const hist = await get(`${BASE}/LSW/lsHstListR.do`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded", Referer: url },
        body: new URLSearchParams({ lsId, lsiSeq: pageSeq }),
      });
      const current = pickCurrentVersion(parseHistory(hist), today);
      if (current) ({ lsiSeq, efYd } = current);
    } catch {
      // 연혁 조회 실패 시 아래 시행일 검사로 판단
    }
  }
  if (efYd > today) throw new Error(`${def.name}: 현행 판을 확인하지 못했습니다 (조회된 판 시행일 ${efYd})`);

  const body = new URLSearchParams({ lsiSeq, efYd, chrClsCd: "010202", ancYnChk: "0" });
  const html = await get(`${BASE}/LSW/lsInfoR.do`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", Referer: url },
    body,
  });
  const articles = parseArticles(html);
  if (articles.length < 3) throw new Error(`${def.name}: 조문을 읽지 못했습니다 (${articles.length}개)`);
  return {
    key,
    name: def.name,
    // 확인한 판(시행일)의 고유 주소. 이후 개정되어도 근거로 삼은 원문을 그대로 볼 수 있다.
    url: `${BASE}/LSW/lsInfoP.do?lsiSeq=${lsiSeq}&efYd=${efYd}`,
    lsiSeq,
    effectiveDate: `${efYd.slice(0, 4)}-${efYd.slice(4, 6)}-${efYd.slice(6, 8)}`,
    articles,
  };
}

/** 여러 법령을 가져온다. 실패한 법령은 failures에 이유와 함께 담는다. */
export async function fetchLaws(keys) {
  const laws = [];
  const failures = [];
  for (const key of [...new Set(keys)]) {
    try {
      laws.push(await fetchLaw(key));
    } catch (e) {
      failures.push({ key, name: LAWS[key]?.name ?? key, error: e.message });
    }
  }
  return { laws, failures };
}

/**
 * 주제와 관련된 조문을 골라 근거 자료(evidence)로 만든다.
 * 각 조문에 E1, E2 … 식별자를 붙여 원고의 claims가 이를 가리키게 한다.
 */
/** 근거 조문 한 개에 넣는 최대 글자 수. 짧으면 긴 조문의 뒤쪽 호·목이 잘려 사실 검토가 맞는 내용을 근거 없음으로 지적한다 */
export const ARTICLE_MAX_CHARS = 6000;

export function selectEvidence(laws, { must = [], boost = [] }, maxArticles = 14, maxChars = 20_000) {
  const scored = [];
  for (const law of laws) {
    for (const a of law.articles) {
      const hay = `${a.title} ${a.text}`;
      const mustHits = must.filter((k) => hay.includes(k)).length;
      if (mustHits === 0) continue;
      const boostHits = boost.filter((k) => hay.includes(k)).length;
      const titleHits = [...must, ...boost].filter((k) => a.title.includes(k)).length;
      scored.push({ law, a, score: mustHits * 3 + boostHits * 2 + titleHits * 4 - a.text.length / 4000 });
    }
  }
  scored.sort((x, y) => y.score - x.score);
  const picked = [];
  let total = 0;
  for (const s of scored) {
    if (picked.length >= maxArticles) break;
    const text = s.a.text.length > ARTICLE_MAX_CHARS ? `${s.a.text.slice(0, ARTICLE_MAX_CHARS)}…` : s.a.text;
    if (total + text.length > maxChars && picked.length >= 4) continue;
    total += text.length;
    picked.push({
      id: `E${picked.length + 1}`,
      lawKey: s.law.key,
      lawName: s.law.name,
      lawUrl: s.law.url,
      effectiveDate: s.law.effectiveDate,
      article: s.a.no,
      articleTitle: s.a.title,
      text,
      fullText: s.a.text,
    });
  }
  return picked;
}

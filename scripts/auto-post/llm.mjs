// AI 모델(OpenAI 호환 API: EXAONE · NVIDIA · GPT): 초안 작성 · 수정 · 검토
// 모델은 글을 쓰는 도구일 뿐 근거가 아니다. 사실관계는 validate.mjs가 법령 원문과 직접 대조한다.

import { Agent, fetch } from "undici";
import { CATEGORY_SLUGS } from "./validate.mjs";

const REQUEST_TIMEOUT_MS = 900_000; // 긴 원고는 추론에 10분을 넘기기도 한다
// Node 내장 fetch는 응답 헤더를 5분(headersTimeout)까지만 기다려, 추론이 5분을 넘으면 "fetch failed"로 끊긴다.
// 추론 모델은 응답 전체를 다 만든 뒤에야 헤더를 보내므로 제한을 요청 타임아웃과 같게 늘린다.
const dispatcher = new Agent({ headersTimeout: REQUEST_TIMEOUT_MS, bodyTimeout: REQUEST_TIMEOUT_MS });

/** API 오류 (재시도 후에도 실패) */
export class ApiError extends Error {
  constructor(message, cause) {
    super(message);
    this.name = "ApiError";
    this.cause = cause;
  }
}

const SYSTEM_PROMPT = `당신은 농막·농촌체류형 쉼터·농업용 창고·가설건축물·농어촌민박 인허가 정보 블로그의 원고를 쓰는 작성 도구입니다.

[원칙]
- 독자가 실제로 검색한 질문 하나에 명확하게 답한다.
- 법령 내용·요건·절차·서류·기간·비용·수치는 [근거 조문]에 있는 내용만 쓴다. 근거 조문에 없는 숫자, 조문 번호, 법령명은 쓰지 않는다.
- 근거 조문으로 확인할 수 없거나 지역·사업 규모에 따라 달라지는 사항은 단정하지 말고 to_confirm(관할 기관에 확인할 항목)으로 보낸다.
- 본문에는 to_confirm, claims, evidence 같은 JSON 필드 이름이나 근거 id(E1 등)를 쓰지 않는다. 독자에게는 "아래 신청 전에 관청에 물어볼 것"처럼 쓴다.
- 법령은 「법령명」 제N조 형식으로 쓰고, 근거 조문 목록에 있는 법령·조문만 언급한다.
- 친숙하고 간결한 한국어, ~합니다체로 통일. 정확하고 읽기 쉬운 문장.
- 작성자의 나이·성별·경력·경험을 지어내지 않는다. "제가 취재해 보니" 같은 체험담, 가상의 인터뷰·사례를 만들지 않는다.
- 과장 표현(총정리, 완벽, 무조건, 꿀팁 등)과 키워드 반복 나열을 쓰지 않는다.
- 글자 수를 채우려고 불필요한 문장을 늘리지 않고, 필요한 설명은 생략하지 않는다.

[출력]
- 지정된 JSON만 출력한다. 코드블록·설명 문장 금지.
- 본문 필드(intro, sections[].body, conclusion.body)는 Markdown이다. 소제목은 ### 만 쓴다(#, ## 금지 — ## 는 시스템이 붙인다).
- 서류·요건·절차는 사진보다 표(| 항목 | 내용 |)나 체크리스트(- [ ] 항목)가 이해에 도움이 되면 적극 사용한다.`;

function evidenceBlock(evidence) {
  return evidence
    .map((e) => `[${e.id}] 「${e.lawName}」 ${e.article}(${e.articleTitle}) — 시행 ${e.effectiveDate}\n${e.text}`)
    .join("\n\n");
}

export function draftPrompt({ topic, evidence, relatedPosts, recentTitles, checkedDate }) {
  return `다음 질문에 답하는 블로그 글 1편을 작성하세요.

[독자의 질문]
${topic.question}
(대상: ${topic.subject}, 유형: ${topic.facetLabel}, 카테고리: ${topic.category})

[근거 조문] — 국가법령정보센터 현행 법령 원문, ${checkedDate} 확인
${evidenceBlock(evidence)}

[내부 링크 후보] — 본문 흐름상 자연스러울 때만 Markdown 링크로 1~2개 연결. 목록에 없는 주소는 쓰지 않는다.
${relatedPosts.length ? relatedPosts.map((p) => `- ${p.title} → /blog/${p.slug}`).join("\n") : "- (없음)"}

[최근 제목] — 제목·관점이 겹치지 않게
${recentTitles.map((t) => `- ${t}`).join("\n") || "- (없음)"}

[유형별 작성 방향]
- 관련 법령 정리: 조문을 나열만 하지 말고, 독자가 어떤 상황에서 어느 조문을 봐야 하는지 표로 정리한다 (법령·조문·내용 요약·확인할 때).
- 허가 문의 준비: 관할 기관에 문의하기 전에 준비할 자료와 물어볼 질문을 체크리스트로 정리하고, 근거 조문으로 그 이유를 설명한다.
- 운영 규정: 신고 이후 운영자가 지켜야 할 의무와 관리 포인트를 근거 조문 중심으로 설명한다. 근거 없는 마케팅·수익 조언은 쓰지 않는다.
- 비용·세금: 법령에 적힌 기준만 설명하고, 개별 세액·수수료·공사비는 단정하지 않고 확인 항목으로 보낸다.
- 농막·농촌체류형 쉼터: 주거 목적 사용 금지·제한, 면적·입지 기준을 서로 혼동하지 않도록 구분해 설명한다.
- 창고·가설건축물: 건축허가·건축신고·가설건축물 허가·축조신고·농지전용신고 중 어느 절차의 기준인지 조문으로 구분하고, 한 절차의 요건을 다른 절차에 그대로 옮겨 쓰지 않는다.

[구성]
이 블로그는 "답 먼저, 설명은 상황별로" 형식을 쓴다.
- 서론(intro): 독자의 질문을 한두 문장으로 짚은 뒤, 곧바로 "**한눈에 보기**" 표(| 궁금한 점 | 짧은 답 |, 2~4행)로 핵심 답을 먼저 보여 준다. 표의 답도 근거 조문 범위 안에서만 쓴다. 표에는 근거 조문으로 답할 수 있는 질문만 넣고, "관할 기관 확인"처럼 답이 없는 칸은 만들지 않는다. 일부만 확인되는 질문이면 조문이 정한 부분을 먼저 답하고 남는 것만 짧게 덧붙인다(예: "부지 1만㎡ 미만이면 허용 시설입니다. 다른 인허가는 시·군에 확인"). 조문으로 전혀 답할 수 없는 질문은 표에서 빼고 to_confirm에 쓴다.
- 본론(sections): 독자 상황별로 나눈다 (예: "이미 농막이 있는 경우", "새로 설치하려는 경우"). 각 소주제에서 판단 기준·절차·주의사항을 구체적으로. 소주제 수(2~5개)와 단락 길이는 설명에 필요한 만큼.
- 본론의 마지막 소주제는 heading을 "자주 묻는 질문"으로 하고, body에 "### Q. 질문" 아래 2~4문장 답을 2~4개 쓴다. 근거 조문으로 답할 수 있는 질문만 고른다.
- 결론(conclusion): 3문장 안팎으로 정리하고 독자가 다음에 확인할 일을 안내한다. 본문을 되풀이하지 않는다.
- claims: 본문에 쓴 법령 관련 사실 주장마다 근거 조문 id와, 그 조문에서 그대로 복사한 구절(quote, 8~80자, 띄어쓰기·문장부호 포함 원문 그대로)을 단다. 최소 3개.
- images: 대표 이미지 1장의 Pixabay 검색어(영어 2~4단어, 글 내용과 직접 관련된 장면). 본문 이미지는 이해에 실제로 도움이 될 때만 최대 2장, 이유(reason)와 함께. 서류·요건·절차 설명에는 이미지 대신 표나 체크리스트를 쓴다.
  alt는 사진에 보이는 장면을 구체적으로 묘사하는 한국어 15~60자. 실제 허가 부지·승인 사례인 것처럼 쓰지 않는다.

[JSON 형식]
{
  "title": "글 내용과 적용 범위를 정확히 설명하는 제목, 20~45자",
  "description": "검색 결과에 보일 요약, 80~150자",
  "category": "${CATEGORY_SLUGS.join(" | ")} 중 하나",
  "tags": ["키워드 3~6개"],
  "scope": "적용 지역·범위 한 문장 (예: 전국 공통 법령 기준, 시·군 조례와 운영지침은 별도 확인)",
  "intro": "Markdown",
  "sections": [{ "heading": "소주제 제목", "body": "Markdown" }],
  "conclusion": { "heading": "결론 소제목", "body": "Markdown" },
  "to_confirm": ["관할 기관에 확인할 항목"],
  "claims": [{ "text": "본문에 쓴 사실 주장", "evidence": "E1", "quote": "근거 조문 원문 구절" }],
  "images": {
    "hero": { "query": "", "alt": "" },
    "inline": [{ "after_section": 0, "query": "", "alt": "", "reason": "" }]
  }
}`;
}

const REVIEW_PROMPT = `당신은 법령 정보 블로그 원고의 사실 검토자입니다. [근거 조문]과 [원고]를 대조해 문제만 찾아 JSON으로 답하세요.

판단 기준
- conflict: 원고 내용이 근거 조문과 다르거나 반대되는 경우 (요건·주체·절차 순서·기관·수치)
- unsupported: 근거 조문에서 확인할 수 없는데 단정한 내용 (관할 기관 확인 항목으로 돌려야 함)
- overstatement: 지역·규모에 따라 다른 사항을 전국 공통처럼 단정, 결과(승인·색인 등)를 보장하는 표현
- 근거 조문 끝이 "…"이면 그 뒤가 잘린 것이다. 잘린 부분에 있을 수 있는 내용은 unsupported로 지적하지 말고, 보이는 부분과 어긋날 때만 conflict로 지적한다.
where에는 원고의 해당 문장을 그대로 복사하고, detail에는 근거 id와 맞는 조문 원문 구절을 함께 쓴다.
문체·구성 취향은 지적하지 않는다. "신청 전에 관청에 물어볼 것"과 "참고한 법령" 목록은 검토 대상이 아니다. 문제가 없으면 issues를 빈 배열로.

{"issues": [{"type": "conflict | unsupported | overstatement", "where": "원고의 해당 문장", "detail": "무엇이 왜 문제인지, 근거 id"}]}`;

// ── 모델 호출 순서: 주 모델(AI_PRIMARY: exaone | nvidia | gpt, 기본 exaone) → 나머지 (EXAONE → NVIDIA → GPT 순) ──
// 키가 없는 모델은 건너뛴다. GitHub에서는 변수 AI_PRIMARY로 코드 수정 없이 주 모델을 바꾼다.
// AI_PRIMARY=gpt: GPT만 쓰고, GPT가 토큰·크레딧 부족(HTTP 429)일 때만 EXAONE로 바꾼다. NVIDIA는 쓰지 않는다.
const FALLBACK_TIMEOUT_MS = 600_000;
/** 이번 실행에서 더 부르지 않는 모델과 그 이유 (키 만료·인증 실패, 하루 호출 한도 소진) */
const blocked = new Map();

export const NVIDIA_BASE_URL = "https://integrate.api.nvidia.com/v1";
export const nvidiaModel = (env) => env.NVIDIA_MODEL || "nvidia/nemotron-3-ultra-550b-a55b";
/** GPT 모델 id (OPENAI_MODEL, 예전 이름 FALLBACK_MODEL도 읽는다) */
export const gptModel = (env) => env.OPENAI_MODEL || env.FALLBACK_MODEL || "gpt-5.4-mini"; // gpt-5-mini는 단종(404)
/** 이번 글을 쓰는 데 실제로 쓴 모델 (generate.mjs가 회차마다 takeModelsUsed()로 꺼낸다) */
let modelsUsed = new Set();

export function takeModelsUsed() {
  const list = [...modelsUsed];
  modelsUsed = new Set();
  return list;
}

/** 주 모델의 이름 (기록에 남는 값: EXAONE, NVIDIA 모델 id 또는 GPT 모델 id) */
export function primaryModel(env) {
  if (env.AI_PRIMARY === "gpt" && env.OPENAI_API_KEY) return gptModel(env);
  if (env.AI_PRIMARY === "nvidia" || !env.EXAONE_API_KEY) return env.NVIDIA_API_KEY ? nvidiaModel(env) : gptModel(env);
  return "EXAONE";
}

/** GPT 전용 모드에서 EXAONE로 넘어가는 실패: 토큰·크레딧 부족 또는 토큰 한도 초과 (HTTP 429) */
export const isTokenShortage = (e) => e?.status === 429;

function providers(env) {
  const list = [];
  const gptOnly = env.AI_PRIMARY === "gpt" && env.OPENAI_API_KEY;
  if (env.EXAONE_API_KEY && env.EXAONE_BASE_URL && env.EXAONE_MODEL) {
    list.push({ name: "EXAONE", label: "EXAONE", baseUrl: env.EXAONE_BASE_URL, apiKey: env.EXAONE_API_KEY, model: env.EXAONE_MODEL, maxTokens: Number(env.EXAONE_MAX_TOKENS) || 16000, timeoutMs: REQUEST_TIMEOUT_MS });
  }
  if (env.NVIDIA_API_KEY && !gptOnly) {
    list[env.AI_PRIMARY === "nvidia" ? "unshift" : "push"]({ name: "NVIDIA", baseUrl: NVIDIA_BASE_URL, apiKey: env.NVIDIA_API_KEY, model: nvidiaModel(env), maxTokens: Number(env.NVIDIA_MAX_TOKENS) || 32_000, timeoutMs: REQUEST_TIMEOUT_MS, stream: true });
  }
  if (env.OPENAI_API_KEY) {
    list[env.AI_PRIMARY === "gpt" ? "unshift" : "push"]({ name: "GPT", baseUrl: "https://api.openai.com/v1", apiKey: env.OPENAI_API_KEY, model: gptModel(env), maxTokens: 100_000, timeoutMs: FALLBACK_TIMEOUT_MS, stream: true });
  }
  return list.filter((p) => !blocked.has(p.name));
}

/** SSE 스트림 응답을 모은다 (응답이 오래 없으면 게이트웨이 504가 날 수 있어 스트리밍으로 받는다) */
async function readStream(res) {
  let content = "", finish = null, usage = null, buffer = "";
  const decoder = new TextDecoder();
  for await (const chunk of res.body) {
    buffer += decoder.decode(chunk, { stream: true });
    let i;
    while ((i = buffer.indexOf("\n")) >= 0) {
      const line = buffer.slice(0, i).trim();
      buffer = buffer.slice(i + 1);
      if (!line.startsWith("data:")) continue;
      const data = line.slice(5).trim();
      if (data === "[DONE]") continue;
      const json = JSON.parse(data);
      if (json.usage) usage = json.usage;
      const c = json.choices?.[0];
      if (c?.delta?.content) content += c.delta.content;
      if (c?.finish_reason) finish = c.finish_reason;
    }
  }
  return { content, finish, usage };
}

async function callProvider(p, messages, { temperature, label, attempts }) {
  // OpenAI 추론 모델(gpt-5 이후 전부, o*)은 temperature를 받지 않고 max_completion_tokens를 쓴다
  const reasoningModel = /^(gpt-([5-9]|\d{2,})|o\d)/.test(p.model);
  const body = {
    model: p.model,
    messages,
    ...(reasoningModel ? { max_completion_tokens: Math.min(p.maxTokens, 100_000) } : { temperature, max_tokens: p.maxTokens }),
    response_format: { type: "json_object" },
    ...(p.stream ? { stream: true, stream_options: { include_usage: true } } : {}),
  };
  let lastError;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    const started = Date.now();
    try {
      const res = await fetch(`${p.baseUrl.replace(/\/+$/, "")}/chat/completions`, {
        method: "POST",
        headers: { Authorization: `Bearer ${p.apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(p.timeoutMs),
        dispatcher,
      });
      if (!res.ok) {
        const text = await res.text();
        const err = new Error(`${p.name} HTTP ${res.status}: ${text.slice(0, 200)}`);
        err.status = res.status;
        err.dayRemaining = res.headers.get("x-day-rate-limit-remaining");
        err.quota = /insufficient_quota/.test(text); // OpenAI 크레딧 소진 (본문 앞 200자 밖에 있을 수 있다)
        throw err;
      }
      let content, finish, usage;
      if (p.stream) ({ content, finish, usage } = await readStream(res));
      else {
        const json = JSON.parse(await res.text());
        content = json.choices?.[0]?.message?.content ?? "";
        finish = json.choices?.[0]?.finish_reason;
        usage = json.usage;
      }
      const day = res.headers.get("x-day-rate-limit");
      console.log(
        `  ${p.name} ${label} 응답 ${((Date.now() - started) / 1000).toFixed(0)}초, 토큰 ${usage?.completion_tokens ?? "?"} (입력 ${usage?.prompt_tokens ?? "?"}), 종료 ${finish}` +
          (day ? `, 오늘 남은 호출 ${res.headers.get("x-day-rate-limit-remaining")}/${day}` : ""),
      );
      modelsUsed.add(p.label ?? p.model);
      return content;
    } catch (e) {
      lastError = e;
      const cause = e.cause?.code || e.cause?.message;
      console.warn(`  ${p.name} ${label} 호출 실패 (${attempt}/${attempts}, ${((Date.now() - started) / 1000).toFixed(0)}초): ${e.message}${cause ? ` (${cause})` : ""}`);
      if (e.status === 401 || e.status === 403) break; // 키 만료·인증 실패: 재시도해도 같다
      if (e.status === 429 && e.dayRemaining === "0") break; // 하루 한도 소진
      if (e.status === 429 && e.quota) break; // 크레딧 소진: 기다려도 같다
      if (e.status && e.status >= 400 && e.status < 500 && e.status !== 429) break;
      if (attempt < attempts) await new Promise((r) => setTimeout(r, e.status === 429 ? 30_000 * attempt : 5_000 * attempt));
    }
  }
  throw lastError;
}

async function chat(env, messages, { temperature = 0.6, label = "" } = {}) {
  const list = providers(env);
  if (list.length === 0) throw new ApiError(`${label} 호출 불가: 사용할 수 있는 모델이 없습니다${blocked.size ? ` (${blockedReasons()})` : ""}`);
  const errors = [];
  for (const [i, p] of list.entries()) {
    const gptOnly = env.AI_PRIMARY === "gpt" && p.name === "GPT";
    const hasFallback = i < list.length - 1 && !gptOnly;
    try {
      // 대체 모델이 있으면 1번만 시도한다 (시간 초과 재시도에 최대 15분이 더 걸리므로)
      return await callProvider(p, messages, { temperature, label, attempts: hasFallback ? 1 : 2 });
    } catch (e) {
      errors.push(`${p.name}: ${e.message}`);
      if (p.name !== "GPT" && (e.status === 401 || e.status === 403)) blocked.set(p.name, `인증 실패 HTTP ${e.status} (API 키 만료 가능성)`);
      if (e.status === 429 && e.dayRemaining === "0") blocked.set(p.name, "오늘 호출 한도 소진");
      if (gptOnly) {
        if (!isTokenShortage(e) || i === list.length - 1) break; // 토큰 부족이 아니면 EXAONE로 넘기지 않는다
        if (e.quota) blocked.set("GPT", "크레딧(토큰) 소진");
        console.warn(`  → GPT 토큰 부족: ${list[i + 1].name}(${list[i + 1].model})로 대체`);
        continue;
      }
      if (hasFallback) console.warn(`  → ${list[i + 1].name}(${list[i + 1].model})로 대체`);
    }
  }
  throw new ApiError(`${label} 호출 실패: ${errors.join(" / ")}`);
}

/** 이번 실행에서 쓰지 못하게 된 모델과 이유 (없으면 빈 문자열) */
export function blockedReasons() {
  return [...blocked].map(([name, why]) => `${name}: ${why}`).join(", ");
}

export function parseJson(content) {
  const start = content.indexOf("{");
  const end = content.lastIndexOf("}");
  if (start < 0 || end < start) throw new Error("JSON을 찾을 수 없습니다");
  return JSON.parse(content.slice(start, end + 1));
}

const str = (v) => String(v ?? "").trim();
const md = (v) =>
  str(v)
    .replace(/^#{1,2}\s+/gm, "### ") // #, ## 는 ### 로 낮춘다 (## 는 본론 소제목 전용)
    .replace(/\n{3,}/g, "\n\n");

/** 모델 응답 → 정규화된 원고 */
export function normalizeDraft(raw) {
  const img = (i) => ({ query: str(i?.query), alt: str(i?.alt), reason: str(i?.reason), after_section: Number.isInteger(i?.after_section) ? i.after_section : -1 });
  return {
    title: str(raw.title).replace(/\s+/g, " "),
    description: str(raw.description).replace(/\s+/g, " "),
    category: str(raw.category),
    tags: Array.isArray(raw.tags) ? raw.tags.map((t) => str(t).replace(/^#/, "")).filter(Boolean).slice(0, 6) : [],
    scope: str(raw.scope),
    intro: md(raw.intro),
    sections: Array.isArray(raw.sections) ? raw.sections.map((s) => ({ heading: str(s?.heading).replace(/^#+\s*/, ""), body: md(s?.body) })) : [],
    conclusion: { heading: str(raw.conclusion?.heading).replace(/^#+\s*/, ""), body: md(raw.conclusion?.body) },
    to_confirm: Array.isArray(raw.to_confirm) ? raw.to_confirm.map(str).filter(Boolean) : [],
    claims: Array.isArray(raw.claims) ? raw.claims.map((c) => ({ text: str(c?.text), evidence: str(c?.evidence), quote: str(c?.quote) })) : [],
    images: {
      hero: raw.images?.hero ? img(raw.images.hero) : null,
      inline: Array.isArray(raw.images?.inline) ? raw.images.inline.slice(0, 2).map(img).filter((i) => i.query && i.reason) : [],
    },
  };
}

/** 대화 세션: 초안 → (문제 전달) → 수정본 */
export function createWriter(env, input) {
  const messages = [
    { role: "system", content: SYSTEM_PROMPT },
    { role: "user", content: draftPrompt(input) },
  ];
  async function ask(label) {
    for (let parseTry = 0; parseTry < 2; parseTry++) {
      const content = await chat(env, messages, { label });
      try {
        const draft = normalizeDraft(parseJson(content));
        messages.push({ role: "assistant", content: JSON.stringify(draft) });
        return draft;
      } catch (e) {
        console.warn(`  JSON 파싱 실패: ${e.message}`);
        messages.push({ role: "assistant", content }, { role: "user", content: "형식이 올바르지 않습니다. 지정된 JSON만 다시 출력하세요." });
      }
    }
    throw new ApiError(`AI ${label}: 올바른 JSON을 받지 못했습니다`);
  }
  return {
    draft: () => ask("초안"),
    revise: (problems, round, { strict = false } = {}) => {
      const how = strict
        ? `같은 지적이 되풀이되고 있습니다. 이번에는 고쳐 쓰지 말고 다음 중 하나만 하세요.
- 지적된 문장(표의 칸·목록 항목·자주 묻는 질문의 답 포함)이 근거 조문 원문 문구로 바로 옮길 수 있으면 원문 문구대로 바꾸세요.
- 그럴 수 없으면 그 문장을 본문에서 지우고, 확인이 필요한 내용은 to_confirm 항목으로 옮기세요. 지운 뒤 앞뒤 문장이 자연스럽게 이어지게 하고, 그 문장을 가리키던 claims도 지우세요.
- 지적되지 않은 문장은 바꾸지 마세요.`
        : `- 지적마다 근거 조문의 해당 문구를 다시 읽고, 조문 표현(주체·요건·단서·예외 조건·항·호 번호)을 빠뜨리거나 바꾸지 말고 쓰세요.
- 근거 조문에서 확인되지 않는 수치·조문·법령·실무 관행은 본문에서 빼고 to_confirm 항목으로 옮기세요.
- 같은 내용이 서론 표, 본문, 자주 묻는 질문, 결론에 반복되면 모든 곳을 함께 고치세요.
- claims의 quote는 근거 조문 원문을 한 글자도 바꾸지 말고 복사하세요.
- 나머지 내용과 문체는 유지하세요.`;
      messages.push({
        role: "user",
        content: `검증에서 아래 문제가 나왔습니다. 문제를 고친 전체 JSON을 다시 출력하세요.
${how}

${problems.map((p) => `- [${p.kind}] ${p.detail}`).join("\n")}`,
      });
      return ask(`수정${round}`);
    },
  };
}

/** 검토: 근거 조문과 원고를 대조해 conflict / unsupported / overstatement 목록 */
export async function reviewDraft(env, { draft, evidence, composedText }) {
  const content = await chat(
    env,
    [
      { role: "system", content: REVIEW_PROMPT },
      { role: "user", content: `[근거 조문]\n${evidenceBlock(evidence)}\n\n[원고]\n# ${draft.title}\n\n${composedText}` },
    ],
    { temperature: 0.1, label: "검토" },
  );
  let parsed;
  try {
    parsed = parseJson(content);
  } catch {
    throw new ApiError("AI 검토: 올바른 JSON을 받지 못했습니다");
  }
  const issues = Array.isArray(parsed.issues) ? parsed.issues : [];
  return issues
    .map((i) => ({ type: str(i?.type), where: str(i?.where).slice(0, 200), detail: str(i?.detail).slice(0, 300) }))
    .filter((i) => ["conflict", "unsupported", "overstatement"].includes(i.type));
}

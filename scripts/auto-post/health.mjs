// 외부 서비스 연결 점검 → 실행 요약($GITHUB_STEP_SUMMARY). 키 값은 출력하지 않는다.

import { fetch as undiciFetch } from "undici";
import { env, redact, summary } from "./common.mjs";
import { db } from "./store.mjs";
import { NVIDIA_BASE_URL, gptModel, nvidiaModel, primaryModel } from "./llm.mjs";
import { LAWS, fetchLaw, fetchLaws } from "./laws.mjs";

/** --check-sources: 법령 원문 전체 접근 점검 */
export async function checkSources() {
  console.log("▶ 근거 자료 접근 점검");
  const { laws, failures } = await fetchLaws(Object.keys(LAWS));
  for (const l of laws) console.log(`  ✔ ${l.name} (시행 ${l.effectiveDate}, 조문 ${l.articles.length}개)`);
  for (const f of failures) console.log(`  ✖ ${f.name}: ${f.error}`);
  summary(["## 근거 자료 접근 점검", "", `- 법령 원문: ${laws.length}/${laws.length + failures.length}개 성공`, ...laws.map((l) => `  - ✔ ${l.name} (시행 ${l.effectiveDate})`), ...failures.map((f) => `  - ✖ ${f.name}: ${f.error}`)]);
  if (failures.length) process.exitCode = 1;
}

/** "YYYY-MM-DD" → { date, daysLeft } (한국 날짜 기준). 형식이 틀리면 null */
export function keyExpiry(value, now = new Date()) {
  const m = String(value ?? "").trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const end = Date.UTC(+m[1], +m[2] - 1, +m[3]) - 9 * 3_600_000; // 그날 0시(KST)
  const today = new Date(now.getTime() + 9 * 3_600_000);
  const start = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()) - 9 * 3_600_000;
  return { date: m[0], daysLeft: Math.round((end - start) / 86_400_000) };
}

/** 가벼운 연결 점검 (공개 확인 때마다 실행). 생성 비용이 드는 호출은 하지 않는다 */
export async function healthMode() {
  console.log("▶ 서비스 연결 점검");
  const results = [];
  const record = (service, status, detail) => {
    const icon = status === "ok" ? "✔" : status === "not_configured" ? "–" : "⚠";
    results.push(`- ${icon} ${service}: ${redact(detail)}`);
    console.log(`  ${icon} ${service}: ${redact(detail)}`);
  };

  try {
    const law = await fetchLaw("rural");
    record("국가법령정보센터", "ok", `${law.name} 현행(시행 ${law.effectiveDate}) 조회 성공`);
  } catch (e) {
    record("국가법령정보센터", "error", e.message);
  }

  try {
    const { error } = await db().from("runs").select("run_key").limit(1);
    record("Supabase", error ? "error" : "ok", error ? `blog_choinseo 조회 실패: ${error.message}` : "blog_choinseo 조회 성공");
  } catch (e) {
    record("Supabase", "error", e.message);
  }

  if (!env.PIXABAY_API_KEY) record("Pixabay", "not_configured", "PIXABAY_API_KEY 없음");
  else {
    try {
      const res = await fetch(`https://pixabay.com/api/?${new URLSearchParams({ key: env.PIXABAY_API_KEY, q: "farm", per_page: "3" })}`, { signal: AbortSignal.timeout(20_000) });
      record("Pixabay", res.ok ? "ok" : "error", res.ok ? "검색 API 응답 정상" : `HTTP ${res.status}`);
    } catch (e) {
      record("Pixabay", "error", e.message);
    }
  }

  // EXAONE: 모델 목록 조회(호출 한도 차감 없음) + 키 만료일 알림 (GitHub 변수 EXAONE_KEY_EXPIRES_AT)
  const primary = primaryModel(env) === "EXAONE" ? "EXAONE" : primaryModel(env) === gptModel(env) ? "GPT" : "NVIDIA";
  if (!env.EXAONE_API_KEY || !env.EXAONE_BASE_URL) record("EXAONE", "not_configured", "EXAONE_API_KEY / EXAONE_BASE_URL 없음");
  else {
    const exp = keyExpiry(env.EXAONE_KEY_EXPIRES_AT);
    try {
      const res = await undiciFetch(`${env.EXAONE_BASE_URL.replace(/\/+$/, "")}/models`, { headers: { Authorization: `Bearer ${env.EXAONE_API_KEY}` }, signal: AbortSignal.timeout(20_000) });
      const role = primary === "EXAONE" ? "주 모델" : primary === "GPT" ? "대체 모델 (GPT 토큰 부족 시에만)" : "대체 모델";
      if (res.status === 401 || res.status === 403) record("EXAONE", "error", `API 키 인증 실패(HTTP ${res.status}) — GitHub Secrets의 EXAONE_API_KEY를 새 키로 바꿔 주세요`);
      else if (exp && exp.daysLeft <= 7) record("EXAONE", "error", `API 키 ${exp.daysLeft < 0 ? `만료됨(${exp.date})` : `${exp.daysLeft}일 후 만료(${exp.date})`} — 새 키로 바꾸거나 변수 AI_PRIMARY=nvidia로 주 모델을 바꿔 주세요`);
      else if (res.ok) record("EXAONE", "ok", `${role} · API 인증·응답 정상${exp ? ` · 키 만료 ${exp.date} (${exp.daysLeft}일 남음)` : ""}`);
      else record("EXAONE", "error", `모델 목록 HTTP ${res.status}`);
    } catch (e) {
      record("EXAONE", "error", e.message);
    }
  }

  // NVIDIA: 1토큰짜리 호출(모델 목록은 키 없이도 열려 인증 확인이 안 된다) + API 키 만료일 알림 (GitHub 변수 NVIDIA_KEY_EXPIRES_AT, 7일 전부터 경고)
  const expiry = keyExpiry(env.NVIDIA_KEY_EXPIRES_AT);
  const fallback = env.OPENAI_API_KEY ? ` 그동안 ${gptModel(env)}로 대체해 생성합니다.` : "";
  if (primary === "GPT") record("NVIDIA", "ok", "사용 안 함 (AI_PRIMARY=gpt: GPT만 쓰고 토큰 부족 시 EXAONE)");
  else if (!env.NVIDIA_API_KEY) record("NVIDIA", "not_configured", "NVIDIA_API_KEY 없음");
  else {
    try {
      const res = await undiciFetch(`${NVIDIA_BASE_URL}/chat/completions`, {
        method: "POST",
        headers: { Authorization: `Bearer ${env.NVIDIA_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({ model: nvidiaModel(env), messages: [{ role: "user", content: "hi" }], max_tokens: 1 }),
        signal: AbortSignal.timeout(60_000),
      });
      if (res.status === 401 || res.status === 403) record("NVIDIA", "error", `API 키 인증 실패(HTTP ${res.status}) — 새 키를 발급해 GitHub Secrets의 NVIDIA_API_KEY를 바꿔 주세요.${fallback}`);
      else if (expiry && expiry.daysLeft <= 7)
        record("NVIDIA", "error", `API 키 ${expiry.daysLeft < 0 ? `만료됨(${expiry.date})` : `${expiry.daysLeft}일 후 만료(${expiry.date})`} — 새 키로 NVIDIA_API_KEY와 변수 NVIDIA_KEY_EXPIRES_AT를 바꿔 주세요.${fallback}`);
      else if (res.ok) record("NVIDIA", "ok", `${primary === "NVIDIA" ? "주 모델" : "대체 모델"} · API 인증·응답 정상${expiry ? ` · 키 만료 ${expiry.date} (${expiry.daysLeft}일 남음)` : " · 키 만료일 미입력(NVIDIA_KEY_EXPIRES_AT)"}`);
      else record("NVIDIA", "error", `모델 ${nvidiaModel(env)} 호출 HTTP ${res.status}`);
    } catch (e) {
      record("NVIDIA", "error", e.message);
    }
  }

  const gptRole = primary === "GPT" ? "OpenAI(주)" : "OpenAI(대체)";
  if (!env.OPENAI_API_KEY) record("OpenAI(대체)", "not_configured", "OPENAI_API_KEY 없음 — EXAONE·NVIDIA가 모두 실패하면 그 회차는 생성되지 않습니다");
  else {
    try {
      // 모델 목록 조회는 단종된 모델도 통과시켜 실제로 짧게 호출해 본다
      const res = await undiciFetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: { Authorization: `Bearer ${env.OPENAI_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({ model: gptModel(env), messages: [{ role: "user", content: "hi" }], max_completion_tokens: 16 }),
        signal: AbortSignal.timeout(60_000),
      });
      record(gptRole, res.ok ? "ok" : "error", res.ok ? (primary === "GPT" ? `주 모델 ${gptModel(env)} · API 인증 정상` : `마지막 대체 모델 ${gptModel(env)} 준비됨 (EXAONE·NVIDIA 실패 시에만 사용)`) : `모델 ${gptModel(env)} 호출 HTTP ${res.status} — 모델 단종이면 OPENAI_MODEL을, 아니면 OpenAI 키·결제 상태를 확인해 주세요`);
    } catch (e) {
      record(gptRole, "error", e.message);
    }
  }
  summary(["## 서비스 연결 점검", "", ...results]);
}

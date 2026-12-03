// 발행 스크립트 공통: 경로, 환경변수, 비밀 값 가리기, 진행 기록, 오류 분류

import { appendFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { ApiError } from "./exaone.mjs";

export const env = process.env;

/** 저장소 루트 */
export const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
export const POSTS_DIR = join(ROOT, "content", "posts");
export const DRAFTS_DIR = join(ROOT, "content", "drafts");
export const RUNS_FILE = join(ROOT, "data", "runs.json");
export const IMAGES_DIR = join(ROOT, "public", "images", "pixabay");

export const GITHUB_RUN = env.GITHUB_RUN_ID ? `${env.GITHUB_SERVER_URL}/${env.GITHUB_REPOSITORY}/actions/runs/${env.GITHUB_RUN_ID}` : "";

// ── 비밀 값이 로그·요약에 남지 않도록 가린다 (공개 저장소) ───────────────────
const SECRET_KEYS = ["EXAONE_API_KEY", "PIXABAY_API_KEY", "OPENAI_API_KEY", "RESEND_API_KEY", "CRON_SECRET", "GITHUB_DISPATCH_TOKEN", "GITHUB_TOKEN"];
export function redact(s, source = env) {
  let out = String(s);
  for (const v of SECRET_KEYS.map((k) => source[k]).filter((v) => v && v.length >= 8)) out = out.split(v).join("***");
  return out.replace(/key=[A-Za-z0-9_-]{10,}/g, "key=***").replace(/Bearer\s+[A-Za-z0-9._-]{10,}/g, "Bearer ***");
}

let patched = false;
export function patchConsole() {
  if (patched) return;
  patched = true;
  for (const m of ["log", "warn", "error"]) {
    const orig = console[m].bind(console);
    console[m] = (...a) => orig(...a.map((x) => (typeof x === "string" ? redact(x) : x)));
  }
}

export class SourceError extends Error {}

export function errorKind(e) {
  if (e instanceof ApiError) return "api";
  if (e instanceof SourceError) return "source";
  return "internal";
}

/** 진행 기록 (회차 기록 notes에 저장) */
export function createNotes() {
  const list = [];
  const note = (type, detail) => {
    const text = typeof detail === "string" ? detail : JSON.stringify(detail);
    list.push({ type, detail: redact(text).slice(0, 600) });
    console.log(`  · [${type}] ${text}`);
  };
  return { list, note };
}

/** GitHub Actions 실행 요약($GITHUB_STEP_SUMMARY)에 쓴다. 로컬에서는 콘솔에만 출력 */
export function summary(lines) {
  const text = redact(`${lines.join("\n")}\n`);
  if (env.GITHUB_STEP_SUMMARY) appendFileSync(env.GITHUB_STEP_SUMMARY, text);
  else console.log(`\n${text}`);
}

export function requireEnv(keys) {
  const missing = keys.filter((k) => !env[k]);
  if (missing.length) throw new Error(`환경변수가 없습니다: ${missing.join(", ")}`);
}

/** 한국 날짜 YYYY-MM-DD */
export const kstYmd = (date = new Date()) => new Date(date.getTime() + 9 * 3600_000).toISOString().slice(0, 10);

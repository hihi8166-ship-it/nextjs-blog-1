// 회차(slot)별 실행 기록: Supabase blog_choinseo.runs
//
// 워크플로 concurrency로 실행은 한 번에 하나씩이라 같은 회차를 동시에 고치는 일은 없다.
// 스크립트는 최근 기록을 한 번 읽어 메모리({ runs: { [회차 키]: 기록 } })에서 판단하고, 바뀐 회차만 저장한다.
//
// 회차 상태(status)
//   scheduled : 글을 예약 상태로 저장 (publish_at에 자동 공개)
//   held      : 검증 미통과 → 보류 상태로 저장 (운영자가 확인 후 posts.status를 scheduled로 바꿔야 공개)
//   skipped   : 쓸 주제가 없음
//   failed    : 오류 → 다음 생성 실행에서 재시도 (최대 MAX_ATTEMPTS번)
// 공개 확인(publishStatus): published | failed(다음 확인에서 재점검) | not_published(보류·실패로 공개할 글 없음)

import { db, unwrap } from "./store.mjs";

export const MAX_ATTEMPTS = 3;
const LOAD_DAYS = 14; // 판단에 쓰는 것은 최근 3일과 다가오는 2일치뿐이다
const DONE = new Set(["scheduled", "held", "skipped"]);

const COLUMNS = {
  slotAt: "slot_at",
  status: "status",
  attempts: "attempts",
  trigger: "trigger",
  githubRun: "github_run",
  startedAt: "started_at",
  finishedAt: "finished_at",
  topicKey: "topic_key",
  slug: "slug",
  url: "url",
  aiModel: "ai_model",
  errorKind: "error_kind",
  error: "error",
  notes: "notes",
  publishStatus: "publish_status",
  publishError: "publish_error",
  publishCheckedAt: "publish_checked_at",
};

export function runToRow(key, run) {
  const row = { run_key: key };
  for (const [field, column] of Object.entries(COLUMNS)) row[column] = run[field] ?? null;
  return { ...row, attempts: run.attempts ?? 0, notes: run.notes ?? [] };
}

export function rowToRun(row) {
  return Object.fromEntries(Object.entries(COLUMNS).map(([field, column]) => [field, row[column] ?? null]));
}

export async function loadRuns(now = new Date()) {
  const since = new Date(now.getTime() - LOAD_DAYS * 86_400_000).toISOString();
  const rows = unwrap(await db().from("runs").select("*").gte("slot_at", since).order("slot_at"), "회차 기록 조회");
  return { runs: Object.fromEntries(rows.map((r) => [r.run_key, rowToRun(r)])) };
}

export async function saveRun(data, key) {
  unwrap(await db().from("runs").upsert(runToRow(key, data.runs[key])), "회차 기록 저장");
}

/**
 * 회차 점유 판단. 반환: { claimed: true, attempt } | { claimed: false, reason }
 * 이미 끝난 회차(scheduled·held·skipped)와 재시도 한도를 넘은 회차는 건너뛴다.
 */
export function claimSlot(data, slot, meta) {
  const prev = data.runs[slot.key];
  if (prev && DONE.has(prev.status)) return { claimed: false, reason: `이미 처리된 회차 (${prev.status})` };
  if (prev && prev.attempts >= MAX_ATTEMPTS) return { claimed: false, reason: `재시도 한도(${MAX_ATTEMPTS}회) 초과 — 마지막 오류: ${prev.errorKind ?? ""} ${prev.error ?? ""}`.trim() };
  const attempt = (prev?.attempts ?? 0) + 1;
  data.runs[slot.key] = {
    slotAt: slot.at.toISOString(),
    status: "running",
    attempts: attempt,
    trigger: meta.trigger,
    githubRun: meta.githubRun || null,
    startedAt: new Date().toISOString(),
  };
  return { claimed: true, attempt };
}

export function finishSlot(data, slotKey, values) {
  const prev = data.runs[slotKey] ?? {};
  data.runs[slotKey] = { ...prev, ...values, finishedAt: new Date().toISOString() };
}

/** 공개 확인 결과 기록 */
export function markPublish(data, slotKey, values) {
  const prev = data.runs[slotKey];
  if (!prev) return;
  data.runs[slotKey] = { ...prev, ...values, publishCheckedAt: new Date().toISOString() };
}

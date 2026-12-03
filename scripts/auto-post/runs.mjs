// 회차(slot)별 실행 기록: data/runs.json
//
// 데이터베이스 없이 저장소 파일로 기록한다. 워크플로가 실행 후 이 파일을 글과 함께 커밋한다.
// 워크플로 concurrency로 실행은 한 번에 하나씩이라 파일을 동시에 고치는 일은 없다.
//
// 회차 상태(status)
//   scheduled : 글을 content/posts에 저장 (publishAt에 자동 공개)
//   held      : 검증 미통과 → content/drafts에 보류 (운영자가 확인 후 content/posts로 옮겨야 공개)
//   skipped   : 쓸 주제가 없음
//   failed    : 오류 → 다음 생성 실행에서 재시도 (최대 MAX_ATTEMPTS번)
// 공개 확인(publishStatus): published | failed(다음 확인에서 재점검) | not_published(보류·실패로 공개할 글 없음)

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { RUNS_FILE } from "./common.mjs";

export const MAX_ATTEMPTS = 3;
/** 이보다 오래된 회차 기록은 지운다 */
export const KEEP_DAYS = 120;
const DONE = new Set(["scheduled", "held", "skipped"]);

export function loadRuns(file = RUNS_FILE) {
  try {
    const json = JSON.parse(readFileSync(file, "utf8"));
    return { runs: json.runs && typeof json.runs === "object" ? json.runs : {} };
  } catch (e) {
    if (e.code === "ENOENT") return { runs: {} };
    throw new Error(`${file}을 읽지 못했습니다: ${e.message}`);
  }
}

export function saveRuns(data, file = RUNS_FILE, now = new Date()) {
  const cutoff = now.getTime() - KEEP_DAYS * 86_400_000;
  const runs = Object.fromEntries(
    Object.entries(data.runs)
      .filter(([, r]) => !r.slotAt || new Date(r.slotAt).getTime() >= cutoff)
      .sort(([a], [b]) => a.localeCompare(b)),
  );
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, `${JSON.stringify({ runs }, null, 2)}\n`);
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

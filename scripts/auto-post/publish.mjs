// 공개 확인: 발행 시각이 지난 회차의 글이 사이트에 실제로 나왔는지 점검하고 data/runs.json에 기록한다.
// 공개 자체는 사이트가 publishAt으로 처리한다(배포된 글 파일 중 시각이 지난 글만 보여 줌). 이 작업은
//  1) 공개 페이지·sitemap·RSS 점검, 2) 회차 기록, 3) 실행 요약($GITHUB_STEP_SUMMARY)을 맡는다.

import { SITE_URL } from "../../lib/site.ts";
import { redact, summary } from "./common.mjs";
import { loadRuns, markPublish, saveRuns } from "./runs.mjs";
import { currentSlot } from "./slot.mjs";
import { readAllFiles } from "./store.mjs";
import { verifyPublished } from "./verify.mjs";

const WINDOW_MS = 3 * 86_400_000; // 최근 3일 안의 회차만 확인

/** 공개되지 않은 회차의 사유. 공개 대상이면 null */
export function notPublishedReason(run, file) {
  if (file?.folder === "posts") return null;
  if (file?.folder === "drafts") return "보류(검증 미통과) — content/drafts에서 확인 후 content/posts로 옮겨야 공개";
  if (!run) return "글 생성이 한 번도 실행되지 않음";
  if (run.status === "failed") return `글 생성 실패 (${run.errorKind ?? ""}) — 공개할 글 없음`;
  if (run.status === "skipped") return run.error || "쓸 주제 없음";
  if (run.status === "running") return "발행 시각까지 글 생성이 끝나지 않음";
  return "글 파일 없음";
}

/** 확인 대상 회차: 시각이 지났고, 최근 WINDOW_MS 안이며, 아직 결론(published·not_published)이 없는 회차 */
export function dueRuns(runs, now) {
  return Object.entries(runs)
    .filter(([, r]) => r.slotAt && new Date(r.slotAt) <= now && now.getTime() - new Date(r.slotAt).getTime() < WINDOW_MS)
    .filter(([, r]) => r.publishStatus !== "published" && r.publishStatus !== "not_published")
    .map(([key, r]) => ({ key, ...r }));
}

export async function publishMode({ now = new Date(), verifyOptions } = {}) {
  console.log(`▶ 공개 확인 ${now.toISOString()}`);
  const lines = ["## 공개 확인", ""];
  const data = loadRuns();
  const files = readAllFiles();

  // 이번 회차 기록이 아예 없으면 (생성이 돌지 않음) 남긴다
  const slot = currentSlot(now);
  if (slot && now.getTime() - slot.at.getTime() < 8 * 3600_000 && !data.runs[slot.key]) {
    data.runs[slot.key] = { slotAt: slot.at.toISOString(), status: "skipped", attempts: 0, trigger: "publish-check", error: "발행 시각까지 글이 생성되지 않음" };
  }

  const due = dueRuns(data.runs, now);
  if (!due.length) lines.push("- 확인할 회차가 없습니다");
  for (const run of due) {
    const file = files.find((f) => f.runKey === run.key) ?? (run.slug ? files.find((f) => f.slug === run.slug) : undefined);
    const reason = notPublishedReason(run, file);
    if (reason) {
      markPublish(data, run.key, { publishStatus: "not_published", publishError: reason });
      lines.push(`- ⏸ ${run.key}: ${reason}`);
      continue;
    }
    if (new Date(file.publishAt) > now) {
      lines.push(`- ⏳ ${run.key}: 공개 예정 ${file.publishAt} (운영자가 시각을 바꾼 글)`);
      continue;
    }
    const url = `${SITE_URL}/blog/${encodeURIComponent(file.slug)}`;
    const v = /localhost|127\.0\.0\.1/.test(SITE_URL) ? { ok: false, problems: ["로컬 주소라 점검 생략"] } : await verifyPublished(SITE_URL, file, url, verifyOptions);
    if (v.ok) {
      markPublish(data, run.key, { publishStatus: "published", publishError: null, url });
      lines.push(`- ✔ 공개: [${file.title}](${url}) — 200·title·description·canonical·H1·구조화 데이터·sitemap·RSS 확인`);
    } else {
      markPublish(data, run.key, { publishStatus: "failed", publishError: redact(v.problems.join(" / ")).slice(0, 1000), url });
      lines.push(`- ⚠ 공개 점검 실패: ${file.title} — ${v.problems.join(" / ")} (다음 공개 확인에서 다시 점검)`);
      process.exitCode = 1;
    }
  }
  saveRuns(data, undefined, now);
  summary(lines);
}

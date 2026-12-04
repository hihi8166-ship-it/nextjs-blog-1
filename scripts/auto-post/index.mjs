#!/usr/bin/env node
// 농막/농촌체류형쉼터/농어촌 민박 허가노트: 글 자동 작성·검증·예약 발행 (데이터베이스 없이 저장소 파일로 운영)
//
//   node --env-file=.env scripts/auto-post/index.mjs --generate            # 다가오는 회차 글 생성 → content/posts·drafts, data/runs.json
//   node --env-file=.env scripts/auto-post/index.mjs --generate --dry-run  # 파일을 쓰지 않고 한 회차 원고·판정 출력
//   node --env-file=.env scripts/auto-post/index.mjs --publish             # 발행 시각이 지난 글의 공개 점검·기록
//   node --env-file=.env scripts/auto-post/index.mjs --health              # 서비스 연결 점검
//   node --env-file=.env scripts/auto-post/index.mjs --check-sources       # 법령 원문 전체 접근 점검
//   옵션: --trigger=<이름>  --topic=<topic key>(dry-run 전용)  --now=<ISO 시각>(시험용)
//
// 흐름: 발행 전 글 생성(검증 통과 = content/posts에 예약, 미통과 = content/drafts에 보류) → 워크플로가 커밋·푸시 →
//       Vercel 배포 → 사이트가 publishAt이 지난 글만 공개 → 공개 확인 작업이 점검·기록

import { env, patchConsole, redact } from "./common.mjs";
import { generateMode } from "./generate.mjs";
import { checkSources, healthMode } from "./health.mjs";
import { publishMode } from "./publish.mjs";

patchConsole();
const args = process.argv.slice(2);
const flag = (name) => args.includes(`--${name}`);
const opt = (name) => args.find((a) => a.startsWith(`--${name}=`))?.split("=").slice(1).join("=");

async function main() {
  const now = opt("now") ? new Date(opt("now")) : new Date();
  if (flag("check-sources")) return checkSources();
  if (flag("health")) return healthMode();
  if (flag("publish")) return publishMode({ now });
  return generateMode({
    dryRun: flag("dry-run") || env.DRY_RUN === "true",
    trigger: opt("trigger") || env.GITHUB_EVENT_NAME || "manual",
    topic: opt("topic"),
    now,
  });
}

main().catch((e) => {
  console.error(`✖ 실패: ${redact(e.stack || e.message)}`);
  process.exitCode = 1;
});

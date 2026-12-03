import { timingSafeEqual } from "node:crypto";

/**
 * Vercel Cron → GitHub Actions 자동 발행 워크플로 실행 (workflow_dispatch)
 *
 * GitHub 자체 예약 실행(schedule)은 1시간 이상 늦는 일이 있어 Vercel Cron을 주 실행 수단으로 쓴다 (schedule은 예비).
 *  - mode=generate: 다가오는 회차 초안 생성 → 글·이미지·runs.json 커밋·푸시 → Vercel 자동 배포
 *  - mode=publish : 발행 시각 직후 공개 페이지·sitemap·RSS 점검 (공개 자체는 사이트가 publishAt으로 처리)
 * Hobby 플랜은 지정한 시간대 안의 임의 시각에 실행된다. 같은 작업이 두 번 돌아도 runs.json과 concurrency가 중복을 막는다.
 *
 * GET /api/cron/auto-post?mode=publish|generate  헤더: Authorization: Bearer <CRON_SECRET>  (Vercel Cron이 자동으로 붙임)
 * 환경변수: CRON_SECRET, GITHUB_DISPATCH_TOKEN (이 저장소 Actions: Read and write 권한의 fine-grained PAT)
 */
const REPO = process.env.GITHUB_REPO || "hihi8166-ship-it/nextjs-blog-1";
const WORKFLOW = "auto-post.yml";
const REF = "master";

function isAuthorized(header: string | null): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret || !header) return false;
  const a = Buffer.from(header);
  const b = Buffer.from(`Bearer ${secret}`);
  return a.length === b.length && timingSafeEqual(a, b);
}

const MODES = new Set(["publish", "generate"]);

export async function GET(request: Request) {
  if (!isAuthorized(request.headers.get("authorization"))) {
    return Response.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }
  const mode = new URL(request.url).searchParams.get("mode") ?? "publish";
  if (!MODES.has(mode)) return Response.json({ ok: false, error: "unknown mode" }, { status: 400 });
  const token = process.env.GITHUB_DISPATCH_TOKEN?.trim();
  if (!token) {
    return Response.json({ ok: false, error: "GITHUB_DISPATCH_TOKEN 없음" }, { status: 500 });
  }

  const res = await fetch(`https://api.github.com/repos/${REPO}/actions/workflows/${WORKFLOW}/dispatches`, {
    method: "POST",
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "blog-auto-post-cron",
    },
    body: JSON.stringify({ ref: REF, inputs: { mode, scheduled: true } }),
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });

  if (!res.ok) {
    const detail = await res.text();
    console.error(`워크플로 실행 실패 ${res.status}: ${detail.slice(0, 300)}`);
    return Response.json({ ok: false, status: res.status }, { status: 502 });
  }
  return Response.json({ ok: true, mode, dispatchedAt: new Date().toISOString() });
}

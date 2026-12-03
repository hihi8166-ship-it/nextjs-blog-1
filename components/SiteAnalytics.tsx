"use client";

import { Analytics } from "@vercel/analytics/next";

/** Vercel Web Analytics 페이지뷰 수집 (쿠키 없음, 익명 집계) */
export default function SiteAnalytics() {
  return <Analytics />;
}

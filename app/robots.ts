import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

/**
 * /robots.txt — 모든 검색·AI 로봇에 사이트 전체를 허용한다 (관리자 화면이 없어 막을 경로가 없다).
 * 네이버 검색로봇(Yeti)을 비롯한 주요 로봇은 이름으로 명시한다. 비표준 Host 지시어는 쓰지 않는다.
 */
const NAMED_AGENTS = [
  "Yeti", // 네이버
  "Googlebot",
  "Bingbot",
  "Daumoa", // 다음
  "GPTBot",
  "OAI-SearchBot",
  "ChatGPT-User",
  "ClaudeBot",
  "Claude-User",
  "Claude-SearchBot",
  "PerplexityBot",
  "Google-Extended",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: NAMED_AGENTS, allow: "/" },
      { userAgent: "*", allow: "/" },
    ],
    sitemap: [`${SITE_URL}/sitemap.xml`, `${SITE_URL}/rss.xml`],
  };
}

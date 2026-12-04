import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

/**
 * /robots.txt — 모든 로봇(네이버 Yeti·구글·다음·AI 검색 포함)에 사이트 전체를 허용한다.
 * 막을 경로가 없으므로 가장 단순한 형식(User-Agent: * / Allow: /)만 쓴다.
 * 로봇 이름을 여러 개 묶어 쓰는 형식은 네이버 사이트 점검 도구가 읽지 못한 적이 있다.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/" },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}

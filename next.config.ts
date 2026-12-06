import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  experimental: {
    agentFeedback: true,
    // CSS를 <style>로 HTML에 넣어 렌더링 차단 요청을 없앤다 (Tailwind라 작고, 검색으로 처음 오는 방문자가 대부분)
    inlineCss: true,
  },
  // 목록의 작은 사진은 60, 나머지는 기본 75 (Next 16은 여기 적힌 품질만 허용)
  images: { qualities: [60, 75] },
  cacheComponents: true,
  partialPrefetching: true,
  // 예약 공개: 실행 중(5분 캐시 갱신, sitemap·RSS 요청) content/posts의 글 파일을 읽으므로 배포 결과물에 포함한다
  outputFileTracingIncludes: {
    "/**": ["./content/posts/**/*"],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;

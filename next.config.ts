import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  experimental: {
    agentFeedback: true,
  },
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

import type { NextConfig } from "next";
import { IMAGE_BASE_URL } from "./lib/db";

const nextConfig: NextConfig = {
  /* config options here */
  experimental: {
    agentFeedback: true,
    // CSS를 <style>로 HTML에 넣어 렌더링 차단 요청을 없앤다 (Tailwind라 작고, 검색으로 처음 오는 방문자가 대부분)
    inlineCss: true,
  },
  // 목록의 작은 사진은 60, 나머지는 기본 75 (Next 16은 여기 적힌 품질만 허용)
  // 글 사진은 이 블로그의 Supabase Storage 버킷에서만 가져온다
  images: { qualities: [60, 75], remotePatterns: IMAGE_BASE_URL ? [new URL(`${IMAGE_BASE_URL}**`)] : [] },
  cacheComponents: true,
  partialPrefetching: true,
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

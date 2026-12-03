// 사이트 대표 주소. Vercel 환경변수 NEXT_PUBLIC_SITE_URL로 바꿀 수 있다.
// NEXT_PUBLIC_ 변수는 빌드할 때 값이 박히므로, 값을 바꾼 뒤에는 Redeploy 해야 반영된다.
export const siteUrl = (
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://choinseo.site"
).replace(/\/+$/, "");

export const siteName = "choinseo.site";
export const siteDescription = "choinseo.site 블로그";

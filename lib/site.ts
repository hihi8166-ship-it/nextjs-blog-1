// 사이트 공통 정보. 발행 스크립트(scripts/auto-post)도 import하므로 Node 타입 제거로 실행 가능한 문법만 쓴다.

// 대표 주소. Vercel 환경변수 NEXT_PUBLIC_SITE_URL로 바꿀 수 있다 (끝에 / 없이).
// NEXT_PUBLIC_ 변수는 빌드할 때 값이 박히므로, 값을 바꾼 뒤에는 Redeploy 해야 반영된다.
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://choinseo.site").replace(/\/+$/, "");
/** 예전 이름 (호환용) */
export const siteUrl = SITE_URL;

export const SITE_NAME = "농막/농촌체류형쉼터/농어촌 민박 허가노트";
export const siteName = SITE_NAME;

export const SITE_DESCRIPTION =
  "농막·농촌체류형 쉼터, 농업용 창고·가설건축물, 농어촌민박 신고 기준을 농지법·건축법 조문으로 정리합니다.";

/** 홈 화면 title (검색 결과 제목): 사이트 이름 + 다루는 범위. 네이버 권장 40자 이내 (설명은 80자 이내) */
export const SITE_TITLE = `${SITE_NAME} | 창고·가설건축물`;
export const siteDescription = SITE_DESCRIPTION;

export const SITE_LOCALE = "ko_KR";

/** 방문자에게 보이는 운영 주체: 사이트 이름으로만 표기한다 (연락은 /contact 문의 폼) */
export const OPERATOR_NAME = `${SITE_NAME} 운영팀`;

/** <link rel="alternate" type="application/rss+xml"> — 페이지에서 alternates를 덮어쓸 때도 함께 넣는다 */
export const RSS_ALTERNATE = {
  "application/rss+xml": [{ url: "/rss.xml", title: `${SITE_NAME} RSS` }],
};

/** 카테고리. slug는 URL(/category/[slug])과 글 frontmatter의 category 값으로 쓰인다. */
export const CATEGORIES = [
  { slug: "농어촌민박-신고", name: "농어촌민박 신고", description: "농어촌민박사업 신고 대상, 신고 요건, 신고 절차와 서류에 관한 글" },
  { slug: "농어촌민박-시설기준", name: "민박 시설·안전 기준", description: "농어촌민박의 주택 규모, 객실, 소방·안전시설 등 시설 기준에 관한 글" },
  { slug: "농어촌민박-운영", name: "민박 운영·변경", description: "농어촌민박 운영 규정, 사업자 준수사항, 변경 신고와 폐업, 행정처분에 관한 글" },
  { slug: "농막-설치", name: "농막 설치 기준", description: "농지법 시행규칙의 농막 설치 기준, 가설건축물 신고, 금지 행위에 관한 글" },
  { slug: "농촌체류형-쉼터", name: "농촌체류형 쉼터", description: "농지법 개정으로 도입된 농촌체류형 쉼터의 요건과 설치 절차에 관한 글" },
  { slug: "농지-취득-관리", name: "농지 취득·관리", description: "주말·체험영농 농지 취득, 농지취득자격증명, 처분명령·원상회복·이행강제금 등 농지 관리 기초" },
  { slug: "창고-가설건축물", name: "창고·가설건축물", description: "농업용 창고, 컨테이너·조립식 창고, 비닐하우스·온실, 가설건축물 축조신고와 존치기간에 관한 글" },
  { slug: "건축-소방-위생", name: "건축·소방·위생", description: "민박·농막·쉼터와 관련된 건축법, 소방, 위생 기준의 기초" },
  { slug: "세금-기초", name: "세금 기초", description: "농어촌민박 소득, 농막·쉼터 관련 세금의 기초 개념" },
  { slug: "법령-정리", name: "관련 법령 정리", description: "농어촌정비법·농지법 등 관련 법령의 주요 조문 정리" },
  { slug: "사례-faq", name: "위반 사례·FAQ", description: "흔한 위반 사례, 지자체 확인 사항, 자주 묻는 질문" },
] as const;

export type Category = (typeof CATEGORIES)[number];

export function getCategory(slug: string): Category | undefined {
  return CATEGORIES.find((c) => c.slug === slug);
}

/** 한글 slug를 포함한 경로를 절대 URL로 만든다 (sitemap, RSS, canonical 용). 이미 절대 주소면(Storage 이미지) 그대로 돌려준다. */
export function absoluteUrl(path: string): string {
  if (/^https?:\/\//.test(path)) return path;
  const encoded = path
    .split("/")
    .map((seg) => encodeURIComponent(seg))
    .join("/");
  return `${SITE_URL}${encoded}`;
}

export function postPath(slug: string) {
  return `/blog/${slug}`;
}

export function categoryPath(slug: string) {
  return `/category/${slug}`;
}

/**
 * Google AdSense 게시자 ID (예: "pub-0000000000000000"). 광고 코드·ads.txt·사이트 확인 메타태그에 쓴다.
 * 비워 두면 셋 다 나오지 않는다. 애드센스에서 사이트를 추가할 때 받은 번호를 여기에 넣고 배포하면 된다.
 */
export const ADSENSE_PUBLISHER_ID: string = "";

/** 대표 이미지(1200×630): 글 사진이 없는 페이지(홈·카테고리·문의 등)의 공유·검색 미리보기에 쓴다 */
export const DEFAULT_OG_IMAGE = { url: "/og.png", width: 1200, height: 630, alt: SITE_NAME };
/** 구조화 데이터의 로고 (구글은 112px 이상 정사각형 이미지를 권장) */
export const SITE_LOGO = { "@type": "ImageObject", url: `${SITE_URL}/logo.png`, width: 512, height: 512 };

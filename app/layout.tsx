import type { Metadata } from "next";
import { Noto_Serif_KR } from "next/font/google";
import "./globals.css";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import SiteAnalytics from "@/components/SiteAnalytics";
import AdSense from "@/components/AdSense";
import LateFonts from "@/components/LateFonts";
import {
  ADSENSE_PUBLISHER_ID,
  DEFAULT_OG_IMAGE,
  RSS_ALTERNATE,
  SITE_DESCRIPTION,
  SITE_LOCALE,
  SITE_NAME,
  SITE_TITLE,
  SITE_URL,
} from "@/lib/site";

// 제목용 명조체 (자체 호스팅). 한글 글자는 브라우저가 필요한 조각만 받는다.
// 첫 화면을 늦추지 않도록 페이지가 다 뜬 뒤에 적용한다 (components/LateFonts.tsx, globals.css의 --serif-face).
const serif = Noto_Serif_KR({
  weight: ["600", "700"],
  subsets: ["latin"],
  display: "swap",
  preload: false,
  variable: "--font-noto-serif-kr",
});

// 검색엔진 소유 확인 메타태그 자리: 값(content)만 환경변수에 넣으면 출력된다. 값이 없으면 출력하지 않는다.
//  - GOOGLE_SITE_VERIFICATION: Google Search Console → HTML 태그 방식의 content 값
//  - NAVER_SITE_VERIFICATION : 네이버 서치어드바이저 → HTML 태그 방식의 content 값
// 빌드할 때 값이 박히므로, 값을 넣거나 바꾼 뒤에는 Vercel에서 Redeploy 해야 반영된다.
const googleVerification = process.env.GOOGLE_SITE_VERIFICATION;
const naverVerification = process.env.NAVER_SITE_VERIFICATION;

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: SITE_TITLE,
    template: `%s | ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  // canonical은 페이지마다 지정한다 (layout에 두면 하위 페이지가 모두 홈을 canonical로 물려받음)
  alternates: { types: RSS_ALTERNATE },
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    locale: SITE_LOCALE,
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: [DEFAULT_OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: [DEFAULT_OG_IMAGE.url],
  },
  // 검색 결과에 큰 썸네일·전체 요약을 보여도 된다고 알린다
  robots: {
    index: true,
    follow: true,
    "max-image-preview": "large",
    "max-snippet": -1,
    "max-video-preview": -1,
  },
  verification: {
    ...(googleVerification ? { google: googleVerification } : {}),
    other: {
      // AdSense 사이트 소유 확인 (게시자 ID가 있을 때만)
      ...(ADSENSE_PUBLISHER_ID
        ? { "google-adsense-account": `ca-${ADSENSE_PUBLISHER_ID}` }
        : {}),
      ...(naverVerification
        ? { "naver-site-verification": naverVerification }
        : {}),
    },
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className={`h-full antialiased ${serif.variable}`}>
      <head>
        <meta
          name="naver-site-verification"
          content="85b9b103d7a4e0909cca564378df113cf2f35053"
        />
      </head>
      <body className="flex min-h-full flex-col bg-paper text-ink">
        <SiteHeader />
        <div className="flex-1">{children}</div>
        <SiteFooter />
        <SiteAnalytics />
        <AdSense />
        <LateFonts />
      </body>
    </html>
  );
}

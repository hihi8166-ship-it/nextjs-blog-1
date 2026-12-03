import Script from "next/script";
import { ADSENSE_PUBLISHER_ID } from "@/lib/site";

/** Google AdSense 광고 코드 (자동 광고). 관리자 화면이 없으므로 모든 페이지에 넣는다. */
export default function AdSense() {
  return (
    <Script
      async
      strategy="afterInteractive"
      crossOrigin="anonymous"
      src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-${ADSENSE_PUBLISHER_ID}`}
    />
  );
}

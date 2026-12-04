import Script from "next/script";
import { ADSENSE_PUBLISHER_ID } from "@/lib/site";

/** Google AdSense 광고 코드 (자동 광고). 게시자 ID가 없으면 넣지 않는다. */
export default function AdSense() {
  if (!ADSENSE_PUBLISHER_ID) return null;
  return (
    <Script
      async
      strategy="afterInteractive"
      crossOrigin="anonymous"
      src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-${ADSENSE_PUBLISHER_ID}`}
    />
  );
}

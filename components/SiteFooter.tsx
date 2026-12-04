import Link from "next/link";
import { cacheLife } from "next/cache";
import { SITE_NAME } from "@/lib/site";

/** 저작권 연도: 현재 시각을 읽으므로 캐시해 둔다 (cacheComponents는 캐시 밖에서 new Date()를 막는다) */
async function CopyrightYear() {
  "use cache";
  cacheLife("days");
  return <>{new Date().getFullYear()}</>;
}

export default function SiteFooter() {
  return (
    <footer className="mt-20 bg-ink text-paper/80">
      <div className="mx-auto grid max-w-5xl gap-6 px-4 py-10 text-sm sm:grid-cols-[1fr_auto]">
        <div className="space-y-2">
          <p className="font-serif text-lg font-bold text-paper">{SITE_NAME}</p>
          <p>법령 일반 정보입니다. 실제 신고·설치 가능 여부는 관할 시·군·구청에 확인하세요.</p>
          <p className="text-paper/60">
            © <CopyrightYear /> {SITE_NAME}
          </p>
        </div>
        <ul className="flex gap-4 sm:flex-col sm:gap-2 sm:text-right">
          <li><Link href="/contact" className="hover:underline">문의하기</Link></li>
          <li><Link href="/privacy" className="font-semibold text-paper hover:underline">개인정보처리방침</Link></li>
          <li><Link href="/rss.xml" className="hover:underline">RSS</Link></li>
          <li><Link href="/sitemap.xml" className="hover:underline">사이트맵</Link></li>
        </ul>
      </div>
    </footer>
  );
}

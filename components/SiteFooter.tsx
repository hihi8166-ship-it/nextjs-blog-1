import Link from "next/link";
import { cacheLife } from "next/cache";
import { CONTACT_PHONE, CONTACT_PHONE_HREF, OPERATOR_NAME, SISTER_SITE, SITE_NAME } from "@/lib/site";

/** 저작권 연도: 현재 시각을 읽으므로 캐시해 둔다 (cacheComponents는 캐시 밖에서 new Date()를 막는다) */
async function CopyrightYear() {
  "use cache";
  cacheLife("days");
  return <>{new Date().getFullYear()}</>;
}

export default function SiteFooter() {
  return (
    <footer className="mt-16 border-t border-stone-200 bg-stone-50">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-8 text-sm text-stone-500 sm:flex-row sm:justify-between">
        <div className="flex flex-col gap-1">
          <p>
            운영 {OPERATOR_NAME} · 문의 전화{" "}
            <a href={CONTACT_PHONE_HREF} className="font-semibold text-stone-700 hover:underline">
              {CONTACT_PHONE}
            </a>
          </p>
          <p>
            관광농원·야영장 허가는{" "}
            <a href={SISTER_SITE.url} className="underline underline-offset-2 hover:text-stone-700">
              {SISTER_SITE.name}
            </a>
          </p>
          <p>
            © <CopyrightYear /> {SITE_NAME}
          </p>
        </div>
        <p className="flex gap-4">
          <Link href="/privacy" className="font-semibold hover:underline">개인정보처리방침</Link>
          <Link href="/rss.xml" className="hover:underline">RSS</Link>
          <Link href="/sitemap.xml" className="hover:underline">사이트맵</Link>
        </p>
      </div>
    </footer>
  );
}

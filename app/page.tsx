import type { Metadata } from "next";
import Link from "next/link";
import JsonLd from "@/components/JsonLd";
import PostList from "@/components/PostList";
import { getPublishedPosts } from "@/lib/posts";
import { categoryPath, DEFAULT_OG_IMAGE, RSS_ALTERNATE, SITE_DESCRIPTION, SITE_LOCALE, SITE_NAME, SITE_TITLE, SITE_URL, SITE_LOGO } from "@/lib/site";

// Google 사이트 이름: 홈페이지의 WebSite 구조화 데이터(name, alternateName)를 보고 정한다.
const SITE_JSON_LD = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      url: `${SITE_URL}/`,
      name: SITE_NAME,
      alternateName: ["허가노트", SITE_URL.replace(/^https?:\/\//, "")],
      description: SITE_DESCRIPTION,
      inLanguage: "ko-KR",
      publisher: { "@id": `${SITE_URL}/#organization` },
    },
    {
      "@type": "Organization",
      "@id": `${SITE_URL}/#organization`,
      name: SITE_NAME,
      url: `${SITE_URL}/`,
      logo: SITE_LOGO,
      image: `${SITE_URL}${DEFAULT_OG_IMAGE.url}`,
    },
  ],
};

export const metadata: Metadata = {
  alternates: { canonical: "/", types: RSS_ALTERNATE },
  // 하위 페이지의 openGraph는 layout 값을 통째로 대체하므로 필요한 항목을 모두 지정
  openGraph: {
    type: "website",
    url: "/",
    siteName: SITE_NAME,
    locale: SITE_LOCALE,
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: [DEFAULT_OG_IMAGE],
  },
};

/** 홈 상단 주제 바로가기: 독자가 가장 많이 찾는 여섯 갈래 */
const SHORTCUTS = [
  { slug: "농어촌민박-신고", label: "농어촌민박", line: "신고 대상·요건·서류" },
  { slug: "농막-설치", label: "농막", line: "면적·용도·가설건축물 신고" },
  { slug: "농촌체류형-쉼터", label: "농촌체류형 쉼터", line: "설치 요건·존치기간" },
  { slug: "창고-가설건축물", label: "창고·가설건축물", line: "농업용 창고·컨테이너 신고" },
  { slug: "농지-취득-관리", label: "농지", line: "주말농장 취득·농업인 주택" },
  { slug: "건축-소방-위생", label: "건축·소방", line: "건축신고·소방 기준" },
];

// 글 목록은 lib/posts.ts의 캐시(5분)로 예약 시각이 지난 글이 재배포 없이 나타난다.
export default async function HomePage() {
  const posts = await getPublishedPosts(30);

  return (
    <main className="mx-auto max-w-5xl px-4 py-10 sm:py-14">
      <JsonLd data={SITE_JSON_LD} />
      <section className="mx-auto max-w-2xl text-center">
        <h1 className="font-serif text-2xl font-bold leading-snug text-ink sm:text-3xl">
          농막·쉼터·창고를 놓기 전에, 민박을 열기 전에
          <br />
          법령 원문부터 확인하세요
        </h1>
        <p className="mt-4 text-ink-soft">{SITE_DESCRIPTION}</p>
      </section>

      <section aria-labelledby="shortcut-heading" className="mt-10">
        <h2 id="shortcut-heading" className="mb-3 font-serif text-xl font-bold text-ink">주제별로 찾기</h2>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {SHORTCUTS.map((s) => (
            <li key={s.slug}>
              <Link
                href={categoryPath(s.slug)}
                className="block h-full rounded-sm border border-line bg-paper px-4 py-4 transition hover:border-clay hover:bg-clay-soft"
              >
                <span className="block font-serif text-lg font-bold text-ink">{s.label}</span>
                <span className="mt-1 block text-sm text-ink-soft">{s.line}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="latest-heading" className="mt-14">
        <h2 id="latest-heading" className="mb-2 flex items-baseline justify-between">
          <span className="font-serif text-xl font-bold text-ink">새로 정리한 글</span>
          <span className="text-sm text-ink-soft">매일 0시·8시·16시</span>
        </h2>
        <PostList posts={posts} />
      </section>
    </main>
  );
}

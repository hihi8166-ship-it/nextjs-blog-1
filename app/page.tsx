import type { Metadata } from "next";
import FeaturedPost from "@/components/FeaturedPost";
import JsonLd from "@/components/JsonLd";
import PostList from "@/components/PostList";
import { getPublishedPosts } from "@/lib/posts";
import { CONTACT_PHONE, OPERATOR_NAME, OPERATOR_URL, RSS_ALTERNATE, SITE_DESCRIPTION, SITE_LOCALE, SITE_NAME, SITE_URL } from "@/lib/site";

// Google 사이트 이름: 홈페이지의 WebSite 구조화 데이터(name, alternateName)를 보고 정한다.
const SITE_JSON_LD = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      url: `${SITE_URL}/`,
      name: SITE_NAME,
      alternateName: [OPERATOR_NAME, SITE_URL.replace(/^https?:\/\//, "")],
      description: SITE_DESCRIPTION,
      inLanguage: "ko-KR",
      publisher: { "@id": `${SITE_URL}/#organization` },
    },
    {
      "@type": "Organization",
      "@id": `${SITE_URL}/#organization`,
      name: OPERATOR_NAME,
      url: `${SITE_URL}/`,
      telephone: CONTACT_PHONE,
      sameAs: [OPERATOR_URL],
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
    title: SITE_NAME,
    description: SITE_DESCRIPTION,
  },
};

// 글 목록은 lib/posts.ts의 캐시(5분)로 예약 시각이 지난 글이 재배포 없이 나타난다.
export default async function HomePage() {
  const posts = await getPublishedPosts(30);
  const [featured, ...rest] = posts;

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:py-12">
      <JsonLd data={SITE_JSON_LD} />
      <section className="mb-8">
        <h1 className="text-2xl font-extrabold text-stone-900 sm:text-3xl">{SITE_NAME}</h1>
        <p className="mt-2 text-stone-600">{SITE_DESCRIPTION}</p>
      </section>
      <h2 className="sr-only">최신 글</h2>
      {featured && <FeaturedPost post={featured} />}
      {rest.length > 0 && (
        <div className="mt-10">
          <PostList posts={rest} priorityCount={0} />
        </div>
      )}
      {!featured && <PostList posts={[]} />}
    </main>
  );
}

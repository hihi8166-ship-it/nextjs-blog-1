import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import PostList from "@/components/PostList";
import { getPostsByCategory } from "@/lib/posts";
import { CATEGORIES, DEFAULT_OG_IMAGE, RSS_ALTERNATE, SITE_LOCALE, SITE_NAME, categoryPath, getCategory } from "@/lib/site";
import { normalizeSlug } from "@/lib/slug";

// 정의된 카테고리만 존재한다. 그 외 주소는 notFound()로 404 (cacheComponents에서는 dynamicParams를 쓰지 않는다)
export const ensureStatic = "navigation";

export function generateStaticParams() {
  return CATEGORIES.map((c) => ({ category: c.slug }));
}

export async function generateMetadata({ params }: PageProps<"/category/[category]">): Promise<Metadata> {
  const { category: raw } = await params;
  const category = getCategory(normalizeSlug(raw));
  if (!category) return { title: "페이지를 찾을 수 없습니다", robots: { index: false } };
  // 아직 글이 없는 카테고리는 검색엔진에 색인되지 않게 한다 (빈 페이지 노출 방지)
  const hasPosts = (await getPostsByCategory(category.slug)).length > 0;
  return {
    title: category.name,
    ...(hasPosts ? {} : { robots: { index: false, follow: true } }),
    description: category.description,
    alternates: { canonical: categoryPath(category.slug), types: RSS_ALTERNATE },
    openGraph: {
      type: "website",
      url: categoryPath(category.slug),
      siteName: SITE_NAME,
      locale: SITE_LOCALE,
      title: category.name,
      description: category.description,
      images: [DEFAULT_OG_IMAGE],
    },
  };
}

export default async function CategoryPage({ params }: PageProps<"/category/[category]">) {
  const { category: raw } = await params;
  const category = getCategory(normalizeSlug(raw));
  if (!category) notFound();

  const posts = await getPostsByCategory(category.slug);

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:py-12">
      <nav aria-label="breadcrumb" className="mb-4 text-sm text-ink-soft">
        <Link href="/" className="hover:underline">홈</Link> <span aria-hidden>›</span> {category.name}
      </nav>
      <h1 className="font-serif text-2xl font-bold text-ink sm:text-3xl">{category.name}</h1>
      <p className="mb-8 mt-2 text-ink-soft">{category.description}</p>
      <h2 className="sr-only">글 목록</h2>
      <PostList posts={posts} />
    </main>
  );
}

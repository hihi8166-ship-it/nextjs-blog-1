import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import JsonLd from "@/components/JsonLd";
import CategoryNeighbors from "@/components/CategoryNeighbors";
import CategoryPostsBox, { type CategoryPostItem } from "@/components/CategoryPostsBox";
import PostBody from "@/components/PostBody";
import PostInfo from "@/components/PostInfo";
import ShareButton from "@/components/ShareButton";
import { formatDate, formatShortDate } from "@/lib/format";
import { getPostBySlug, getPostsByCategory, getPublishedPosts, postDescription } from "@/lib/posts";
import { OPERATOR_NAME, OPERATOR_URL, RSS_ALTERNATE, SITE_LOCALE, SITE_NAME, SITE_URL, absoluteUrl, categoryPath, getCategory, postPath } from "@/lib/site";
import { normalizeSlug } from "@/lib/slug";

// 완성된 정적 페이지만 내보낸다: 빌드 뒤에 공개된 글도 첫 요청 때 페이지 전체를 만든 뒤 응답하므로
// 검색엔진이 본문을 바로 받고, 없는 글은 404 상태로 응답한다. 글 데이터는 lib/posts.ts 캐시(5분)로 갱신된다.
export const ensureStatic = "navigation";

/** 아직 공개된 글이 없을 때 빌드가 실패하지 않도록 넣는 자리 (해당 주소는 404) */
const PLACEHOLDER_SLUG = "_";

export async function generateStaticParams() {
  const posts = await getPublishedPosts();
  return posts.length ? posts.map((post) => ({ slug: post.slug })) : [{ slug: PLACEHOLDER_SLUG }];
}

export async function generateMetadata({ params }: PageProps<"/blog/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const post = await getPostBySlug(normalizeSlug(slug));
  if (!post) return { title: "글을 찾을 수 없습니다", robots: { index: false } };

  const url = postPath(post.slug);
  const images = post.thumbnail ? [{ url: post.thumbnail, alt: post.thumbnailAlt || post.title }] : undefined;
  const category = getCategory(post.category);
  const description = postDescription(post);

  return {
    title: post.title,
    description,
    keywords: post.tags,
    alternates: { canonical: url, types: RSS_ALTERNATE },
    openGraph: {
      type: "article",
      url,
      title: post.title,
      description,
      siteName: SITE_NAME,
      locale: SITE_LOCALE,
      publishedTime: post.publishAt,
      modifiedTime: post.updatedAt,
      section: category?.name,
      tags: post.tags,
      images,
    },
    twitter: {
      card: post.thumbnail ? "summary_large_image" : "summary",
      title: post.title,
      description,
      images: post.thumbnail ? [post.thumbnail] : undefined,
    },
  };
}

export default async function PostPage({ params }: PageProps<"/blog/[slug]">) {
  const { slug } = await params;
  const post = await getPostBySlug(normalizeSlug(slug));
  if (!post) notFound();

  const category = getCategory(post.category);
  const categoryPosts: CategoryPostItem[] = (await getPostsByCategory(post.category)).map((p) => ({
    slug: p.slug,
    title: p.title,
    date: formatShortDate(p.publishAt),
  }));
  const url = absoluteUrl(postPath(post.slug));
  const heroImage = post.images.find((img) => img.role === "hero" && img.url === post.thumbnail);

  // 페이지에 실제로 보이는 내용과 같은 값만 넣는다 (제목·요약·이미지·날짜·운영자·근거 자료)
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: postDescription(post),
    image: post.thumbnail ? [absoluteUrl(post.thumbnail)] : undefined,
    datePublished: post.publishAt,
    dateModified: post.updatedAt,
    author: { "@type": "Organization", name: OPERATOR_NAME, url: OPERATOR_URL },
    publisher: { "@type": "Organization", name: SITE_NAME, url: SITE_URL },
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    url,
    inLanguage: "ko-KR",
    articleSection: category?.name,
    keywords: post.tags.join(", "),
    ...(post.sources.length ? { citation: post.sources.map((r) => ({ "@type": "Legislation", name: r.title, url: r.url })) } : {}),
  };

  const updatedShown = post.updatedAt > post.publishAt && formatDate(post.updatedAt) !== formatDate(post.publishAt);

  return (
    <main className="mx-auto max-w-3xl px-4 py-8 sm:py-12">
      <JsonLd data={jsonLd} />
      <ShareButton url={url} title={post.title} sources={post.sources.map((s) => ({ title: `「${s.title}」 ${(s.articles ?? []).join(", ")}`.trim(), url: s.url }))} />
      {category && categoryPosts.length > 0 && (
        <CategoryPostsBox categoryName={category.name} posts={categoryPosts} currentSlug={post.slug} />
      )}
      <article>
        <header className="mb-8">
          <nav aria-label="breadcrumb" className="mb-3 text-sm text-stone-500">
            <Link href="/" className="hover:underline">홈</Link>
            {category && (
              <>
                {" "}<span aria-hidden>›</span>{" "}
                <Link href={categoryPath(category.slug)} className="hover:underline">{category.name}</Link>
              </>
            )}
          </nav>
          {/* 페이지의 유일한 h1 */}
          <h1 className="text-2xl font-extrabold leading-tight text-stone-900 sm:text-4xl">{post.title}</h1>
          <p className="mt-4 text-sm text-stone-500">
            <time dateTime={post.publishAt}>{formatDate(post.publishAt)}</time>
            {updatedShown && (
              <>
                {" · 수정 "}
                <time dateTime={post.updatedAt}>{formatDate(post.updatedAt)}</time>
              </>
            )}
          </p>
          <PostInfo post={post} />
          {post.thumbnail && (
            <figure className="mt-6">
              <Image
                src={post.thumbnail}
                alt={post.thumbnailAlt || post.title}
                width={1200}
                height={675}
                priority
                sizes="(max-width: 768px) 100vw, 768px"
                className="aspect-[16/9] w-full rounded-xl object-cover"
              />
              {heroImage && (
                <figcaption className="mt-2 text-xs text-stone-500">
                  예시 사진 ·{" "}
                  {heroImage.pageURL ? (
                    <a href={heroImage.pageURL} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
                      {heroImage.source} {heroImage.author}
                    </a>
                  ) : (
                    `${heroImage.source} ${heroImage.author ?? ""}`
                  )}
                  {heroImage.license && ` · ${heroImage.license}`}
                </figcaption>
              )}
            </figure>
          )}
        </header>

        <PostBody content={post.content} fallbackAlt={post.title} />

        {post.tags.length > 0 && (
          <ul className="mt-10 flex flex-wrap gap-2" aria-label="태그">
            {post.tags.map((tag) => (
              <li key={tag} className="rounded-full bg-stone-100 px-3 py-1 text-sm text-stone-600">#{tag}</li>
            ))}
          </ul>
        )}
      </article>

      {category && categoryPosts.length > 0 && (
        <CategoryNeighbors
          categoryName={category.name}
          categoryHref={categoryPath(category.slug)}
          posts={categoryPosts}
          currentSlug={post.slug}
        />
      )}
    </main>
  );
}

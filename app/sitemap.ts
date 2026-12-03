import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { loadPublicPosts } from "@/lib/posts";
import { CATEGORIES, absoluteUrl, categoryPath, postPath } from "@/lib/site";

// 요청마다 만든다 (예약 시각이 지난 글이 바로 들어가도록). cacheComponents에서는 force-dynamic 대신 connection()을 쓴다.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  const posts = await loadPublicPosts();

  // 가장 최근에 수정된 시각 (ISO 문자열은 사전순 비교 = 시간순 비교)
  const maxUpdated = (list: typeof posts) =>
    list.reduce<string | undefined>((max, p) => (!max || p.updatedAt > max ? p.updatedAt : max), undefined);
  const latest = maxUpdated(posts);

  const home: MetadataRoute.Sitemap[number] = {
    url: absoluteUrl("/"),
    lastModified: latest ? new Date(latest) : undefined,
    changeFrequency: "daily",
    priority: 1,
  };

  // 글이 있는 카테고리만 (빈 카테고리 페이지는 noindex)
  const categories: MetadataRoute.Sitemap = CATEGORIES.filter((c) => posts.some((p) => p.category === c.slug)).map((c) => {
    const lastModified = maxUpdated(posts.filter((p) => p.category === c.slug));
    return {
      url: absoluteUrl(categoryPath(c.slug)),
      lastModified: lastModified ? new Date(lastModified) : undefined,
      changeFrequency: "weekly",
      priority: 0.6,
    };
  });

  const postEntries: MetadataRoute.Sitemap = posts.map((p) => ({
    url: absoluteUrl(postPath(p.slug)),
    lastModified: new Date(p.updatedAt),
    changeFrequency: "monthly",
    priority: 0.8,
    ...(p.thumbnail ? { images: [absoluteUrl(p.thumbnail)] } : {}),
  }));

  return [
    home,
    ...categories,
    { url: absoluteUrl("/contact"), changeFrequency: "yearly", priority: 0.3 },
    { url: absoluteUrl("/privacy"), changeFrequency: "yearly", priority: 0.2 },
    ...postEntries,
  ];
}

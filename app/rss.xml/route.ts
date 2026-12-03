import { connection } from "next/server";
import { loadPublicPosts, postDescription } from "@/lib/posts";
import { SITE_DESCRIPTION, SITE_NAME, absoluteUrl, getCategory, postPath } from "@/lib/site";

// 요청마다 만든다 (예약 시각이 지난 글이 바로 들어가도록). cacheComponents에서는 force-dynamic 대신 connection()을 쓴다.

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/** CDATA 안에 "]]>"가 들어가면 깨지므로 분리 */
function cdata(value: string): string {
  return `<![CDATA[${value.replace(/]]>/g, "]]]]><![CDATA[>")}]]>`;
}

export async function GET() {
  await connection();
  const posts = (await loadPublicPosts()).slice(0, 20);
  const siteUrl = absoluteUrl("/");
  const lastBuild = posts[0] ? new Date(posts[0].updatedAt) : null;

  const items = posts
    .map((post) => {
      const link = absoluteUrl(postPath(post.slug));
      const category = getCategory(post.category);
      return `    <item>
      <title>${cdata(post.title)}</title>
      <link>${escapeXml(link)}</link>
      <guid isPermaLink="true">${escapeXml(link)}</guid>
      <description>${cdata(postDescription(post))}</description>
      <pubDate>${new Date(post.publishAt).toUTCString()}</pubDate>${
        category ? `\n      <category>${cdata(category.name)}</category>` : ""
      }
    </item>`;
    })
    .join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${cdata(SITE_NAME)}</title>
    <link>${escapeXml(siteUrl)}</link>
    <description>${cdata(SITE_DESCRIPTION)}</description>
    <language>ko</language>${lastBuild ? `\n    <lastBuildDate>${lastBuild.toUTCString()}</lastBuildDate>` : ""}
    <atom:link href="${escapeXml(absoluteUrl("/rss.xml"))}" rel="self" type="application/rss+xml" />
${items}
  </channel>
</rss>
`;

  return new Response(xml, {
    headers: { "Content-Type": "application/rss+xml; charset=utf-8" },
  });
}

import Image from "next/image";
import Link from "next/link";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { IMAGE_BASE_URL } from "@/lib/db";

/** 사이트 안의 이미지(/...)와 이 블로그의 Storage 이미지만 next/image로 최적화한다. 외부 주소는 원본 그대로 */
const isOwn = (src: string) => src.startsWith("/") || (IMAGE_BASE_URL !== "" && src.startsWith(IMAGE_BASE_URL));

/**
 * Markdown 본문 렌더러.
 * - 페이지의 h1은 글 제목 하나뿐이어야 하므로 본문 제목은 한 단계씩 낮춘다 (# → h2, ## → h2, ### → h3 …)
 *   작성 규칙은 "## = 큰 소제목, ### = 작은 소제목" 이며, 실수로 #을 써도 h1이 생기지 않는다.
 * - 이미지는 next/image로 렌더링하고 alt가 비어 있으면 글 제목으로 채운다.
 */
export default function PostBody({ content, fallbackAlt }: { content: string; fallbackAlt: string }) {
  const components: Components = {
    h1: ({ children }) => <h2>{children}</h2>,
    h2: ({ children }) => <h2>{children}</h2>,
    h3: ({ children }) => <h3>{children}</h3>,
    h4: ({ children }) => <h4>{children}</h4>,
    a: ({ href = "", children }) => {
      const internal = href.startsWith("/") || href.startsWith("#");
      return internal ? (
        <Link href={href}>{children}</Link>
      ) : (
        <a href={href} target="_blank" rel="noopener noreferrer">
          {children}
        </a>
      );
    },
    img: ({ src, alt }) => {
      if (typeof src !== "string" || !src) return null;
      const altText = alt?.trim() || fallbackAlt;
      return (
        <Image
          src={src}
          alt={altText}
          width={1200}
          height={675}
          sizes="(max-width: 768px) 100vw, 768px"
          unoptimized={!isOwn(src)}
          className="h-auto w-full rounded-sm"
        />
      );
    },
    // <p> 안에 이미지(<figure> 등)가 들어가도 문제없도록 이미지 단독 문단은 div로
    p: ({ node, children }) => {
      const onlyImage =
        node?.children.length === 1 &&
        node.children[0].type === "element" &&
        node.children[0].tagName === "img";
      return onlyImage ? <div className="my-6">{children}</div> : <p>{children}</p>;
    },
    table: ({ children }) => (
      <div className="overflow-x-auto">
        <table>{children}</table>
      </div>
    ),
  };

  return (
    <div className="prose-content">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {content}
      </ReactMarkdown>
    </div>
  );
}
